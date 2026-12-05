// ============================================================
// クマ
// ============================================================

const Player = {
  x: 0, y: 0, r: 10,
  hp: 100, maxHp: 100,
  angle: 0,      // 向いている方向（ラジアン。0 が右）
  flip: false,   // 左を向いているか
  inv: 0,        // 無敵の残り時間
  kx: 0, ky: 0,  // 飛ばされている速さ
  cool: 0,       // 次の攻撃までの時間
  moving: false,
  walkT: 0,
  down: false,   // 倒れた
  downT: 0,

  reset(x, y) {
    const c = CONFIG.player;
    this.x = x; this.y = y; this.r = c.radius;
    this.maxHp = c.hp; this.hp = c.hp;
    this.angle = 0; this.flip = false;
    this.inv = 0; this.kx = 0; this.ky = 0; this.cool = 0;
    this.moving = false; this.walkT = 0;
    this.down = false; this.downT = 0;
  },

  update(dt) {
    if (this.down) { this.downT += dt; return; }
    const c = CONFIG.player;
    const m = Input.move();
    const len = Math.hypot(m.x, m.y);
    this.moving = len > 0.01;
    if (this.moving) {
      this.angle = Math.atan2(m.y, m.x);
      if (Math.abs(m.x) > 0.1) this.flip = m.x < 0;
      this.walkT += dt * (4 + len * 6);
    }
    const speed = c.speed * Skills.moveScale();
    World.move(this, (m.x * speed + this.kx) * dt, (m.y * speed + this.ky) * dt);
    this.kx *= 0.82; this.ky *= 0.82;
    if (this.inv > 0) this.inv -= dt;

    Weapons.tick(dt);
    this.cool -= dt;
    if (Input.attackHeld() && this.cool <= 0) this.cool = Weapons.attack(this);
  },

  // knock：飛ばされる強さの倍率（毒沼などは弱め）
  hurt(dmg, fromX, fromY, knock = 1) {
    if (this.inv > 0 || this.down) return;
    const scale = Skills.damageTaken(); // バリア中は減る
    if (scale < 1) Effects.ring(this.x, this.y - 4, 22, "#8fe6ff", 0.2);
    dmg = Math.max(1, Math.round(dmg * scale));
    this.hp = Math.max(0, this.hp - dmg);
    this.inv = CONFIG.player.invincibleTime;
    const a = Math.atan2(this.y - fromY, this.x - fromX);
    this.kx = Math.cos(a) * CONFIG.player.knockback * knock;
    this.ky = Math.sin(a) * CONFIG.player.knockback * knock;
    Effects.number(this.x, this.y, dmg, "#ff6b7d");
    Game.shake = CONFIG.shakeOnHurt;
    Game.hurtFlash = 0.25;
    Sound.play("hurt");
    if (this.hp <= 0) { this.down = true; this.downT = 0; Sound.play("gameover"); }
  },

  draw(ctx, cam) {
    const x = Math.round(this.x - cam.x), y = Math.round(this.y - cam.y);
    // 影
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.beginPath(); ctx.ellipse(x, y + 9, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
    // 無敵の間は点滅
    if (this.inv > 0 && this.inv < 5 && !this.down && Math.floor(this.inv * 20) % 2 === 0) return; // 5 秒より長い無敵（エンディング）は点滅しない
    const hitNow = this.inv > CONFIG.player.invincibleTime - 0.1 && this.inv < 5; // ダメージを受けた瞬間だけ白く光る
    const variant = this.down ? "sleep" : hitNow ? "flash" : "normal";
    const img = Assets.sprite("bear", variant, this.flip);
    const bob = this.moving ? Math.abs(Math.sin(this.walkT)) * 2 : 0;
    // 武器が上を向いているときはクマの後ろに、それ以外は前に描く
    const behind = Math.sin(this.angle) < -0.3;
    if (!this.down && behind) Weapons.drawHeld(ctx, this, x, y);
    ctx.drawImage(img, x - img.width / 2, y - img.height / 2 - 4 - Math.round(bob));
    if (!this.down && !behind) Weapons.drawHeld(ctx, this, x, y);
  },
};
