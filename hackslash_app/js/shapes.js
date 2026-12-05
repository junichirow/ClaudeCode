// ============================================================
// 仮の絵（図形）。assets/images/ に画像が無いとき、ここで描いた絵を使う
// ============================================================
// どれも右向きで描く。v は "normal"（普段）か "sleep"（眠っている）。

const Shapes = (() => {
  function ellipse(g, x, y, rx, ry, color) {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
  }
  function circle(g, x, y, r, color) { ellipse(g, x, y, r, r, color); }
  function tri(g, a, b, c, color) {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1]);
    g.closePath();
    g.fill();
  }
  // 赤く光る目（呪われているしるし）
  function redEye(g, x, y) {
    circle(g, x, y, 3, "rgba(255, 40, 70, 0.35)");
    circle(g, x, y, 1.4, "#ff3a52");
  }
  // 閉じた目
  function closedEye(g, x, y, color) {
    g.strokeStyle = color;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x - 1.5, y);
    g.lineTo(x + 1.5, y);
    g.stroke();
  }

  // 伝説の武器は金色の飾りを付ける
  const GOLD = "#ffd34d";

  return {
    // ---- 武器（右向き） ----
    weapon_sword(g, w, h, v) {
      const legend = v === "legend";
      g.fillStyle = legend ? "#fff4c2" : "#d8e2f0";            // 刃
      g.beginPath(); g.moveTo(9, 10); g.lineTo(21, 10); g.lineTo(23, 12); g.lineTo(21, 14); g.lineTo(9, 14); g.closePath(); g.fill();
      g.fillStyle = legend ? "#ffe680" : "#9fb0c8";
      g.fillRect(9, 12, 12, 1);
      g.fillStyle = legend ? GOLD : "#8a6a3a";                  // つば
      g.fillRect(7, 8, 2, 8);
      g.fillStyle = "#5a3a20";                                  // 柄
      g.fillRect(2, 11, 5, 2);
      circle(g, 2, 12, 1.5, legend ? GOLD : "#8a6a3a");
    },
    weapon_spear(g, w, h, v) {
      const legend = v === "legend";
      g.fillStyle = "#6b4a2a";                                  // 柄
      g.fillRect(1, 15, 22, 2);
      g.fillStyle = legend ? "#fff4c2" : "#d8e2f0";             // 穂先
      g.beginPath(); g.moveTo(22, 12); g.lineTo(31, 16); g.lineTo(22, 20); g.closePath(); g.fill();
      g.fillStyle = legend ? GOLD : "#9fb0c8";
      g.fillRect(20, 13, 2, 6);
    },
    weapon_gun(g, w, h, v) {
      const legend = v === "legend";
      g.fillStyle = legend ? "#5a4a20" : "#3a3f4f";             // 銃身
      g.fillRect(6, 9, 16, 4);
      g.fillStyle = legend ? GOLD : "#7d8699";
      g.fillRect(6, 9, 16, 1);
      g.fillRect(20, 8, 2, 1);
      g.fillStyle = "#5a3a20";                                  // 持ち手
      g.beginPath(); g.moveTo(6, 12); g.lineTo(11, 12); g.lineTo(9, 18); g.lineTo(4, 18); g.closePath(); g.fill();
      if (legend) circle(g, 14, 11, 1.5, "#fff4c2");
    },

    // カラス（24×24）
    crow(g, w, h, v) {
      const sleep = v === "sleep";
      const body = sleep ? "#5d5a73" : "#1c1a28", wing = sleep ? "#4a4860" : "#2b2840";
      if (sleep) {
        ellipse(g, 12, 16, 8, 5, body);
        ellipse(g, 10, 16, 6, 3, wing);
        circle(g, 18, 13, 4, body);
        tri(g, [21, 13], [24, 14], [21, 15], "#b9a46a");
        closedEye(g, 18.5, 12.5, "#c9c4dc");
        return;
      }
      tri(g, [10, 12], [0, 3], [4, 14], wing);      // つばさ（上）
      tri(g, [10, 14], [1, 22], [6, 13], wing);     // つばさ（下）
      tri(g, [5, 13], [0, 11], [0, 16], body);      // 尾
      ellipse(g, 11, 13, 7, 4.5, body);
      circle(g, 17, 11, 4, body);
      tri(g, [20, 10], [24, 12], [20, 13], "#8a7a4a"); // くちばし
      redEye(g, 18, 10);
    },

    // フクロウ（28×28）
    owl(g, w, h, v) {
      const sleep = v === "sleep";
      const body = sleep ? "#8a7d6a" : "#4d4256", light = sleep ? "#b8aa92" : "#6d5f76";
      if (!sleep) {
        ellipse(g, 5, 15, 5, 8, "#3a3142");          // つばさ
        ellipse(g, 23, 15, 5, 8, "#3a3142");
      }
      ellipse(g, 14, 16, 8, 10, body);
      ellipse(g, 14, 19, 5, 6, light);
      tri(g, [7, 7], [8, 1], [11, 6], body);         // 耳羽
      tri(g, [21, 7], [20, 1], [17, 6], body);
      if (sleep) {
        closedEye(g, 11, 11, "#2a2230"); closedEye(g, 17, 11, "#2a2230");
      } else {
        circle(g, 11, 11, 3, "#2a2230"); circle(g, 17, 11, 3, "#2a2230");
        redEye(g, 11, 11); redEye(g, 17, 11);
      }
      tri(g, [13, 13], [15, 13], [14, 16], "#c9b06a");
      g.fillStyle = "#8a7a4a";
      g.fillRect(10, 25, 2, 2); g.fillRect(16, 25, 2, 2);
    },

    // イノシシ（40×32）
    boar(g, w, h, v) {
      const sleep = v === "sleep";
      const fur = sleep ? "#8b7363" : "#4a3a33", dark = sleep ? "#6e5a4c" : "#30252a";
      g.fillStyle = dark;
      g.fillRect(9, 24, 4, 6); g.fillRect(25, 24, 4, 6);
      ellipse(g, 18, 18, 14, 9, fur);
      for (let i = 0; i < 5; i++) tri(g, [8 + i * 4, 11], [10 + i * 4, 6], [12 + i * 4, 11], dark); // たてがみ
      ellipse(g, 31, 19, 7, 6, fur);
      ellipse(g, 37, 21, 3, 3, sleep ? "#b39a88" : "#6d5a52");     // 鼻
      g.fillStyle = "#1a1418"; g.fillRect(37, 20, 1, 1); g.fillRect(38, 22, 1, 1);
      tri(g, [33, 24], [36, 28], [35, 23], "#efe6d0");             // きば
      tri(g, [28, 13], [27, 8], [31, 12], dark);                    // 耳
      if (sleep) closedEye(g, 32, 16.5, "#2d2229");
      else redEye(g, 32, 16.5);
    },

    // カエル（24×24）
    frog(g, w, h, v) {
      const sleep = v === "sleep";
      const skin = sleep ? "#7fa06a" : "#3f5d34", belly = sleep ? "#c5d6a8" : "#7f9a5a";
      ellipse(g, 6, 19, 5, 3, skin);                  // 後ろ足
      ellipse(g, 18, 19, 5, 3, skin);
      ellipse(g, 12, 15, 9, 6.5, skin);
      ellipse(g, 12, 17, 6, 3.5, belly);
      circle(g, 8, 9, 3.5, skin); circle(g, 16, 9, 3.5, skin); // 目のふくらみ
      if (sleep) { closedEye(g, 8, 9, "#2a3a22"); closedEye(g, 16, 9, "#2a3a22"); }
      else { redEye(g, 8, 9); redEye(g, 16, 9); }
      g.fillStyle = sleep ? "#4c6a3c" : "#7a3a5a";    // 毒の模様
      g.fillRect(10, 12, 2, 2); g.fillRect(14, 13, 2, 2);
    },

    // オコジョ（24×20）
    stoat(g, w, h, v) {
      const sleep = v === "sleep";
      const fur = sleep ? "#f4f6fb" : "#dfe6f2";
      ellipse(g, 11, 13, 8, 4, fur);
      tri(g, [4, 12], [0, 9], [1, 14], fur);          // しっぽ
      g.fillStyle = "#1a1a22"; g.fillRect(0, 9, 2, 3); // しっぽの先は黒
      circle(g, 18, 10, 4.5, fur);
      circle(g, 16, 5.5, 1.5, fur); circle(g, 20, 5.5, 1.5, fur);
      g.fillStyle = "#c9d3e6"; g.fillRect(6, 16, 2, 3); g.fillRect(14, 16, 2, 3);
      circle(g, 22.5, 11, 0.9, "#1a1a22");
      if (sleep) closedEye(g, 19, 9, "#3a3f55");
      else redEye(g, 19.5, 9);
    },

    // ボス：北の王シロクマ（64×64、右向き）。氷の王冠をかぶっている
    polarBear(g, w, h, v) {
      const sleep = v === "sleep";
      const fur = sleep ? "#f4f7fb" : "#dfe7f1", shade = sleep ? "#d5dde8" : "#aab8cc";
      ellipse(g, 30, 62, 24, 3, "rgba(0, 0, 0, 0)");
      circle(g, 16, 54, 7, shade); circle(g, 40, 54, 7, shade);   // 足
      ellipse(g, 28, 40, 22, 17, fur);                             // 体
      ellipse(g, 26, 46, 14, 9, sleep ? "#ffffff" : "#eef3f9");     // お腹
      circle(g, 37, 14, 3.5, fur); circle(g, 51, 14, 3.5, fur);    // 耳
      circle(g, 37, 14, 1.8, shade); circle(g, 51, 14, 1.8, shade);
      circle(g, 45, 24, 12, fur);                                  // 頭
      ellipse(g, 54, 28, 7, 5, sleep ? "#ffffff" : "#eef3f9");      // 口元
      circle(g, 59, 26.5, 2, "#1a1d26");                           // 鼻
      if (!sleep) {                                                // 氷の王冠
        g.fillStyle = "#9fd8ff";
        g.beginPath();
        g.moveTo(36, 13); g.lineTo(38, 4); g.lineTo(42, 10); g.lineTo(45, 1); g.lineTo(48, 10); g.lineTo(52, 4); g.lineTo(54, 13);
        g.closePath(); g.fill();
        g.fillStyle = "#e6f6ff"; g.fillRect(44, 4, 2, 4);
        redEye(g, 47, 21); circle(g, 47, 21, 2, "#ff3a52");
        g.fillStyle = "#c9d3e6"; g.fillRect(50, 31, 6, 1);       // 口（ぐっと結ぶ）
      } else {
        closedEye(g, 47, 21, "#3a3f55");
        g.fillStyle = "#c9d3e6"; g.fillRect(51, 31, 3, 1);
      }
    },

    // 宝箱（24×20）。v が "open" なら開いた箱
    chest(g, w, h, v) {
      const open = v === "open";
      g.fillStyle = "#4a2e1c"; g.fillRect(2, 8, 20, 11);
      g.fillStyle = "#6e4426"; g.fillRect(3, 9, 18, 9);
      g.fillStyle = "#c9a24a"; g.fillRect(2, 12, 20, 2); g.fillRect(10, 10, 4, 5);
      if (open) {
        g.fillStyle = "#2a1a10"; g.fillRect(3, 6, 18, 3);
        g.fillStyle = "#6e4426"; g.fillRect(2, 0, 20, 5);
        g.fillStyle = "#c9a24a"; g.fillRect(2, 3, 20, 1);
      } else {
        g.fillStyle = "#7d4f2c"; g.fillRect(2, 3, 20, 6);
        g.fillStyle = "#c9a24a"; g.fillRect(2, 7, 20, 1); g.fillRect(10, 5, 4, 4);
        g.fillStyle = "#3a2410"; g.fillRect(11, 7, 2, 2);
      }
    },

    // 霊のサメ（右向き。描くときに半透明にする）
    shark(g, w, h, v) {
      tri(g, [3, 7], [0, 1], [0, 13], "#7fd4ff");             // 尾びれ
      ellipse(g, 13, 7, 10, 4.5, "#bfeeff");                  // 体
      ellipse(g, 14, 8.5, 7, 2, "#e8fbff");                   // お腹
      tri(g, [10, 3], [14, 0], [15, 3.5], "#7fd4ff");         // 背びれ
      tri(g, [11, 10], [14, 13], [15, 10], "#7fd4ff");        // 胸びれ
      circle(g, 19, 6, 1, "#1e5c8a");                         // 目
      g.fillStyle = "#1e5c8a";
      g.fillRect(18, 8.5, 4, 1);                               // 口
    },

    // 主人公：茶色のクマ
    bear(g, w, h, v) {
      circle(g, 9, 27, 3, "#4e2f1b");          // 足
      circle(g, 20, 27, 3, "#4e2f1b");
      ellipse(g, 14, 20, 10, 8.5, "#7a4a2a");  // 体
      ellipse(g, 13, 22, 6, 4.5, "#b07a4f");   // お腹
      circle(g, 15, 5.5, 3, "#7a4a2a");        // 耳
      circle(g, 24, 5.5, 3, "#7a4a2a");
      circle(g, 15, 5.5, 1.5, "#4e2f1b");
      circle(g, 24, 5.5, 1.5, "#4e2f1b");
      circle(g, 20, 11, 7, "#8a5632");         // 頭
      ellipse(g, 24.5, 13.5, 3.5, 2.6, "#d8b08a"); // 口元
      circle(g, 26.5, 12.5, 1.3, "#2a1a10");   // 鼻
      if (v === "sleep") closedEye(g, 21.5, 10, "#2a1a10");
      else g.fillStyle = "#1a1010", g.fillRect(21, 8.5, 2, 2.5);
    },

    // オオカミ
    wolf(g, w, h, v) {
      const sleep = v === "sleep";
      const fur = sleep ? "#8b8aa3" : "#454661";
      const dark = sleep ? "#6d6c86" : "#30304a";
      tri(g, [7, 18], [0, 13], [3, 21], dark);        // しっぽ
      g.fillStyle = dark;                              // 足
      g.fillRect(7, 23, 3, 5); g.fillRect(17, 23, 3, 5);
      ellipse(g, 13, 19, 9.5, 6, fur);                 // 体
      ellipse(g, 12, 21, 6, 3, sleep ? "#a9a8bd" : "#57587a"); // お腹
      tri(g, [19, 11], [20, 4], [23, 10], dark);       // 耳
      tri(g, [24, 10], [26, 4], [27, 11], dark);
      circle(g, 23, 15, 6, fur);                       // 頭
      ellipse(g, 28, 17, 3.5, 2.3, sleep ? "#b7b6c8" : "#6a6b8c"); // 鼻先
      circle(g, 31, 16.5, 1, "#15151f");
      if (sleep) closedEye(g, 24.5, 13.5, "#2d2d40");
      else redEye(g, 25, 13.5);
    },
  };
})();
