import { classifyWandGesture } from './rules';
import type { GestureResult, Point2D, SpellId } from './types';

export interface JoyConState {
  connected: boolean;
  name: string;
  battery: number | null;
  aimX: number; // -1..1
  aimY: number; // -1..1
  strafeX: number; // -1..1 from joystick
  castHeld: boolean;
  shieldHeld: boolean;
  roll: number;
  pitch: number;
  yaw: number;
}

export interface JoyConCallbacks {
  onGesture: (result: GestureResult) => void;
  onCastPress: () => void;
  onShieldChange: (active: boolean) => void;
  onToggleCamera: () => void;
  onSelectSpell: (spell: SpellId) => void;
  onStateChange: (connected: boolean, name: string, battery: number | null) => void;
}

interface HIDDeviceLike {
  opened: boolean;
  vendorId: number;
  productId: number;
  productName: string;
  open: () => Promise<void>;
  close: () => Promise<void>;
  sendReport: (reportId: number, data: BufferSource) => Promise<void>;
  addEventListener: (event: string, listener: (ev: HIDInputReportEventLike) => void) => void;
  removeEventListener: (event: string, listener: (ev: HIDInputReportEventLike) => void) => void;
}

interface HIDInputReportEventLike {
  reportId: number;
  data: DataView;
}

interface HIDNavigator {
  hid?: {
    requestDevice: (options: { filters: Array<{ vendorId: number; productId?: number }> }) => Promise<HIDDeviceLike[]>;
    addEventListener?: (event: string, cb: (e: { device: HIDDeviceLike }) => void) => void;
  };
}

const NINTENDO_VENDOR_ID = 0x057e;
const JOYCON_L_PID = 0x2006;
const JOYCON_R_PID = 0x2007;
const PRO_CONTROLLER_PID = 0x2009;

// Gyro scale from Nintendo Joy-Con raw int16 to rad/s (approx ±2000 dps)
const GYRO_TO_DPS = 2000 / 32768;
const ACCEL_TO_G = 8 / 32768;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export class JoyConController {
  private device: HIDDeviceLike | null = null;
  private packetCounter = 0;
  private callbacks: JoyConCallbacks;
  private strokePoints: Point2D[] = [];
  private lastGestureTime = 0;
  private prevCastBtn = false;
  private prevShieldBtn = false;
  private prevCamBtn = false;
  private prevSpellBtn = false;
  private prevRecenterBtn = false;
  private gyroBiasX = 0;
  private gyroBiasY = 0;
  private gyroBiasZ = 0;
  private biasSamples = 0;
  private isRight = true;

  public state: JoyConState = {
    connected: false,
    name: '',
    battery: null,
    aimX: 0,
    aimY: 0,
    strafeX: 0,
    castHeld: false,
    shieldHeld: false,
    roll: 0,
    pitch: 0,
    yaw: 0,
  };

  constructor(callbacks: JoyConCallbacks) {
    this.callbacks = callbacks;
  }

  public isSupported(): boolean {
    return typeof navigator !== 'undefined' && Boolean((navigator as unknown as HIDNavigator).hid);
  }

  public async connect(): Promise<{ ok: boolean; message: string }> {
    const nav = navigator as unknown as HIDNavigator;
    if (!nav.hid) {
      return {
        ok: false,
        message: 'Trình duyệt này chưa hỗ trợ WebHID. Hãy dùng Chrome/Edge hoặc điều khiển bằng chuột.',
      };
    }

    try {
      const devices = await nav.hid.requestDevice({
        filters: [
          { vendorId: NINTENDO_VENDOR_ID, productId: JOYCON_R_PID },
          { vendorId: NINTENDO_VENDOR_ID, productId: JOYCON_L_PID },
          { vendorId: NINTENDO_VENDOR_ID, productId: PRO_CONTROLLER_PID },
        ],
      });

      if (!devices || devices.length === 0) {
        return { ok: false, message: 'Đã hủy chọn Joy-Con.' };
      }

      const dev = devices[0];
      if (!dev.opened) {
        await dev.open();
      }

      this.device = dev;
      this.isRight = dev.productId !== JOYCON_L_PID;
      this.biasSamples = 0;
      this.gyroBiasX = 0;
      this.gyroBiasY = 0;
      this.gyroBiasZ = 0;
      this.recenter();

      dev.addEventListener('inputreport', this.handleInputReport);

      // Enable IMU (subcommand 0x40 = 0x01)
      await this.sendSubcommand(0x40, new Uint8Array([0x01]));
      await new Promise((r) => window.setTimeout(r, 40));
      // Switch to Standard Full Input Report 0x30 (60Hz with IMU)
      await this.sendSubcommand(0x03, new Uint8Array([0x30]));

      const label =
        dev.productName ||
        (dev.productId === JOYCON_L_PID
          ? 'Joy-Con (L)'
          : dev.productId === PRO_CONTROLLER_PID
            ? 'Pro Controller'
            : 'Joy-Con (R)');

      this.state.connected = true;
      this.state.name = label;
      this.callbacks.onStateChange(true, label, this.state.battery);
      return { ok: true, message: `Đã kết nối ${label}. Bấm +/- để cân chỉnh tâm đũa.` };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể kết nối Joy-Con.';
      return { ok: false, message: msg };
    }
  }

  public async disconnect(): Promise<void> {
    if (this.device) {
      try {
        this.device.removeEventListener('inputreport', this.handleInputReport);
        if (this.device.opened) {
          await this.device.close();
        }
      } catch {
        // ignore close errors
      }
      this.device = null;
    }
    this.state.connected = false;
    this.state.name = '';
    this.state.battery = null;
    this.state.castHeld = false;
    this.state.shieldHeld = false;
    this.state.strafeX = 0;
    this.callbacks.onStateChange(false, '', null);
  }

  public recenter(): void {
    this.state.aimX = 0;
    this.state.aimY = 0;
    this.state.yaw = 0;
    this.state.pitch = 0;
    this.state.roll = 0;
    this.strokePoints = [];
  }

  private async sendSubcommand(subcommand: number, args: Uint8Array): Promise<void> {
    if (!this.device) return;
    const data = new Uint8Array(10 + args.length);
    data[0] = this.packetCounter++ & 0x0f;
    // Neutral rumble bytes (0x00, 0x01, 0x40, 0x40) repeated twice
    data.set([0x00, 0x01, 0x40, 0x40, 0x00, 0x01, 0x40, 0x40], 1);
    data[9] = subcommand;
    data.set(args, 10);
    await this.device.sendReport(0x01, data);
  }

  private handleInputReport = (event: HIDInputReportEventLike): void => {
    if (event.reportId !== 0x30) return;
    const view = event.data;
    if (view.byteLength < 25) return;

    // Battery nibble (upper 4 bits of byte 1 -> 0..8, approx % )
    const batteryRaw = (view.getUint8(1) >> 4) & 0x0f;
    const batteryPct = clamp(Math.round((batteryRaw / 8) * 100), 10, 100);
    if (batteryPct !== this.state.battery) {
      this.state.battery = batteryPct;
      this.callbacks.onStateChange(true, this.state.name, batteryPct);
    }

    // Buttons (bytes 2, 3, 4 in WebHID payload without reportId byte)
    const btnRight = view.getUint8(2);
    const btnShared = view.getUint8(3);
    const btnLeft = view.getUint8(4);

    // Joystick X (12-bit packed)
    let stickXRaw = 2048;
    if (this.isRight) {
      const b0 = view.getUint8(8);
      const b1 = view.getUint8(9);
      stickXRaw = b0 | ((b1 & 0x0f) << 8);
    } else {
      const b0 = view.getUint8(5);
      const b1 = view.getUint8(6);
      stickXRaw = b0 | ((b1 & 0x0f) << 8);
    }
    const normStick = clamp((stickXRaw - 2048) / 1400, -1, 1);
    this.state.strafeX = Math.abs(normStick) > 0.14 ? normStick : 0;

    // Right Joy-Con: ZR (0x80), R (0x40), A (0x08), X (0x02), Plus (0x02 shared)
    // Left Joy-Con: ZL (0x80), L (0x40), Down/Right buttons, Minus (0x01 shared)
    const castBtn = this.isRight
      ? Boolean(btnRight & 0x80) || Boolean(btnRight & 0x08)
      : Boolean(btnLeft & 0x80) || Boolean(btnLeft & 0x04);
    const shieldBtn = this.isRight
      ? Boolean(btnRight & 0x40) || Boolean(btnRight & 0x04)
      : Boolean(btnLeft & 0x40) || Boolean(btnLeft & 0x01);
    const camBtn = this.isRight ? Boolean(btnRight & 0x02) : Boolean(btnLeft & 0x02);
    const spellBtn = this.isRight ? Boolean(btnRight & 0x01) : Boolean(btnLeft & 0x08);
    const recenterBtn = Boolean(btnShared & 0x02) || Boolean(btnShared & 0x01);

    if (castBtn && !this.prevCastBtn) {
      this.callbacks.onCastPress();
    }
    if (shieldBtn !== this.prevShieldBtn) {
      this.callbacks.onShieldChange(shieldBtn);
    }
    if (camBtn && !this.prevCamBtn) {
      this.callbacks.onToggleCamera();
    }
    if (spellBtn && !this.prevSpellBtn) {
      this.callbacks.onSelectSpell('expelliarmus');
    }
    if (recenterBtn && !this.prevRecenterBtn) {
      this.recenter();
    }

    this.prevCastBtn = castBtn;
    this.prevShieldBtn = shieldBtn;
    this.prevCamBtn = camBtn;
    this.prevSpellBtn = spellBtn;
    this.prevRecenterBtn = recenterBtn;
    this.state.castHeld = castBtn;
    this.state.shieldHeld = shieldBtn;

    // Average first IMU sample (bytes 12..23 in WebHID report 0x30 payload)
    const ax = view.getInt16(12, true) * ACCEL_TO_G;
    const ay = view.getInt16(14, true) * ACCEL_TO_G;
    const az = view.getInt16(16, true) * ACCEL_TO_G;
    let gx = view.getInt16(18, true) * GYRO_TO_DPS;
    let gy = view.getInt16(20, true) * GYRO_TO_DPS;
    let gz = view.getInt16(22, true) * GYRO_TO_DPS;

    // Brief initial gyro bias calibration (~0.5s while resting)
    if (this.biasSamples < 30 && Math.abs(gx) < 12 && Math.abs(gy) < 12 && Math.abs(gz) < 12) {
      this.gyroBiasX += gx;
      this.gyroBiasY += gy;
      this.gyroBiasZ += gz;
      this.biasSamples++;
      if (this.biasSamples === 30) {
        this.gyroBiasX /= 30;
        this.gyroBiasY /= 30;
        this.gyroBiasZ /= 30;
      }
      return;
    }

    if (this.biasSamples >= 30) {
      gx -= this.gyroBiasX;
      gy -= this.gyroBiasY;
      gz -= this.gyroBiasZ;
    }

    // Deadzone to stop tiny drift
    const dz = 4.5;
    if (Math.abs(gx) < dz) gx = 0;
    if (Math.abs(gy) < dz) gy = 0;
    if (Math.abs(gz) < dz) gz = 0;

    // Joy-Con held vertically like a wand: yaw from gz/gy, pitch from gy/gx
    const yawDelta = (this.isRight ? -gz : gz) * 0.00055;
    const pitchDelta = (this.isRight ? gy : -gy) * 0.00055;

    this.state.aimX = clamp(this.state.aimX + yawDelta, -0.95, 0.95);
    this.state.aimY = clamp(this.state.aimY + pitchDelta, -0.82, 0.82);
    // Very gentle drift recentering when near idle
    if (Math.abs(gx) + Math.abs(gy) + Math.abs(gz) < 15) {
      this.state.aimX *= 0.996;
      this.state.aimY *= 0.996;
    }
    this.state.yaw = this.state.aimX * 0.65;
    this.state.pitch = this.state.aimY * 0.52;
    this.state.roll = clamp(gx * 0.0028, -0.6, 0.6);

    // Track dynamic stroke for wand gestures
    const now = performance.now();
    const accelMag = Math.hypot(ax, ay, az);
    const dynamicThrust = Math.max(0, accelMag - 1.25);
    const gyroMag = Math.hypot(gx, gy, gz);

    if (gyroMag > 95) {
      this.strokePoints.push({ x: this.state.aimX, y: -this.state.aimY });
      if (this.strokePoints.length > 26) {
        this.strokePoints.shift();
      }
    }

    if ((dynamicThrust > 1.8 || (this.strokePoints.length >= 6 && gyroMag < 55)) && now - this.lastGestureTime > 360) {
      const gesture = classifyWandGesture(this.strokePoints, dynamicThrust);
      if (gesture.gesture) {
        this.lastGestureTime = now;
        this.strokePoints = [];
        this.callbacks.onGesture(gesture);
      }
    }
  };
}
