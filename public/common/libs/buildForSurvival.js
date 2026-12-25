(function (g) {
  "use strict";

  const cj = g.createjs,
    W = 1200,
    H = 675;

  const items = [
    { id: "soil", clip: "mcSoilHover", x: 216, y: 272, w: 105, h: 153, drag: true },
    { id: "pebbles", clip: "mcPebbleOver", x: 344, y: 272, w: 105, h: 153, drag: true },
    { id: "tomato", clip: "mcTomatoHover", x: 723, y: 286, w: 88, h: 143 },
    { id: "sunflower", clip: "mcSunflowerHover", x: 841, y: 286, w: 88, h: 143 },
    { id: "bean", clip: "mcBeansHover", x: 959, y: 286, w: 88, h: 143 }
  ];

  const pouring = {
    nutrients: "mcFertilizerPoursAnim",
    soil: "mcSoilPoursAnim",
    pebbles: "mcPebblePoursAnim",
    tomato: "mcTomatoSeedDropAnim",
    sunflower: "mcSunflowerSeedDropAnim",
    bean: "mcBeansSeedDropAnim"
  };

  function create(canvas, action) {
    const stage = new cj.Stage(canvas);

    stage.enableDOMEvents(false);
    stage.tickOnUpdate = false;

    const root = new cj.Container();

    root.scaleX = canvas.width / W;
    root.scaleY = canvas.height / H;

    stage.addChild(root);

    const clips = new Map();

    let model = null,
      regions = [],
      drag = null,
      press = null,
      focusId = "",
      keyboard = false,
      phase = "",
      revision = -1,
      phaseStart = 0,
      pour = null,
      video = null,
      videoBlocked = false,
      videoError = false,
      raf = 0,
      last = 0,
      destroyed = false,
      now = 0,
      waterSound = false,
      waterTick = 0,
      keyboardWaterTimer = 0,
      lightAt = 0,
      airAt = 0,
      nutrientIcon = null;

    const assets = g.SurvivalPlantAssets;

    const t = key => model?.t(key) || key;

    const state = () => model.state;

    const rect = (x, y, w, h, fill, stroke, r = 0, sw = 2) => {
      const s = new cj.Shape();
      const p = s.graphics;

      if (fill) p.beginFill(fill);

      if (stroke) p.setStrokeStyle(sw).beginStroke(stroke);

      r
        ? p.drawRoundRect(x, y, w, h, r)
        : p.drawRect(x, y, w, h);

      root.addChild(s);

      return s;
    };

    const ellipse = (x, y, w, h, fill, stroke, sw = 2) => {
      const s = new cj.Shape();

      s.graphics.beginFill(fill);

      if (stroke) {
        s.graphics.setStrokeStyle(sw).beginStroke(stroke);
      }

      s.graphics.drawEllipse(x, y, w, h);

      root.addChild(s);

      return s;
    };

    const line = (points, color, width = 2) => {
      const s = new cj.Shape();

      const p = s.graphics
        .setStrokeStyle(width, "round", "round")
        .beginStroke(color);

      p.moveTo(points[0], points[1]);

      for (let i = 2; i < points.length; i += 2) {
        p.lineTo(points[i], points[i + 1]);
      }

      root.addChild(s);

      return s;
    };

    function text(value, x, y, size = 22, color = "#40275f", bold = true, maxWidth) {
      const s = new cj.Text(
        String(value),
        (bold ? "700 " : "") + size + "px Signika, Arial",
        color
      );

      s.textAlign = "center";
      s.textBaseline = "middle";
      s.x = x;
      s.y = y;

      if (maxWidth) s.maxWidth = maxWidth;

      root.addChild(s);

      return s;
    }

    function region(id, x, y, w, h, draggable = false) {
      regions.push({ id, x, y, w, h, draggable });
    }

    function button(
      id, label, x, y, w, h,
      fill = "#a9d88b",
      color = "#15152b",
      size = 25,
      shadow = "#37652c"
    ) {
      rect(x + 6, y + 5, w, h, shadow, "#211433", 10, 2);

      rect(x, y, w, h, fill, "#34264a", 10, 2);

      text(label, x + w / 2, y + h / 2, size, color, true, w - 14);

      region(id, x, y, w + 6, h + 6);
    }

    function mark(x, y, ok, size = 8) {
      if (ok) {
        line(
          [x - size, y, x - size * 0.25, y + size * 0.58,
            x + size, y - size * 0.65],
          "#fff",
          Math.max(2, size * 0.34)
        );
      } else {
        line(
          [x - size * 0.65, y - size * 0.65,
            x + size * 0.65, y + size * 0.65],
          "#fff",
          Math.max(2, size * 0.34)
        );

        line(
          [x + size * 0.65, y - size * 0.65,
            x - size * 0.65, y + size * 0.65],
          "#fff",
          Math.max(2, size * 0.34)
        );
      }
    }

    function circle(id, label, x, y, fill) {
      const size = 53;
      const depth = 7;

      const offset = press?.id === id ? depth : 0;

      const shadowColor =
        id === "replay" ? "#0366cc" : "#b83d43";

      const shadow = new cj.Shape();

      shadow.graphics
        .setStrokeStyle(1)
        .beginStroke("#252525")
        .beginLinearGradientFill(
          [
            shadowColor,
            shadowColor,
            "#000000",
            "#000000"
          ],
          [0, 0.799, 0.8, 1],
          x,
          y,
          x,
          y + size
        )
        .drawCircle(
          x + size / 2 + depth,
          y + size / 2,
          size / 2
        );

      root.addChild(shadow);

      const face = new cj.Shape();

      face.graphics
        .setStrokeStyle(1)
        .beginStroke("#252525")
        .beginFill(fill)
        .drawCircle(
          x + size / 2 + offset,
          y + size / 2,
          size / 2
        );

      root.addChild(face);

      const icon = new cj.Shape();

      icon.x = x + size / 2 + offset;
      icon.y = y + size / 2;

      const p = icon.graphics
        .setStrokeStyle(0.8, "round", "round")
        .beginStroke("#333333")
        .beginFill("#ffffff");

      if (id === "replay") {
        p.moveTo(-11, -11)
          .lineTo(-7, -7)
          .bezierCurveTo(-13, -1, -10, 10, -2, 11)
          .bezierCurveTo(7, 13, 14, 4, 10, -4)
          .lineTo(6, -9)
          .lineTo(6, -3)
          .lineTo(0, -3)
          .lineTo(0, -17)
          .lineTo(14, -17)
          .lineTo(14, -11)
          .lineTo(10, -11)
          .bezierCurveTo(16, -6, 20, 3, 15, 12)
          .bezierCurveTo(9, 22, -6, 21, -14, 12)
          .bezierCurveTo(-20, 5, -18, -4, -11, -11)
          .closePath();
      } else {
        p.moveTo(-13, -8)
          .lineTo(-8, -13)
          .lineTo(0, -5)
          .lineTo(8, -13)
          .lineTo(13, -8)
          .lineTo(5, 0)
          .lineTo(13, 8)
          .lineTo(8, 13)
          .lineTo(0, 5)
          .lineTo(-8, 13)
          .lineTo(-13, 8)
          .lineTo(-5, 0)
          .closePath();
      }

      root.addChild(icon);

      region(id, x, y, size + depth, size);
    }

    function image(asset, x, y, w, h, opacity = 1, rotation = 0) {
      if (!asset) return false;

      const aw = asset.videoWidth || asset.naturalWidth || asset.width;
      const ah = asset.videoHeight || asset.naturalHeight || asset.height;

      if (!aw || !ah) return false;

      const b = new cj.Bitmap(asset);

      b.regX = aw / 2;
      b.regY = ah / 2;
      b.x = x + w / 2;
      b.y = y + h / 2;
      b.scaleX = w / aw;
      b.scaleY = h / ah;
      b.alpha = opacity;
      b.rotation = rotation;

      root.addChild(b);

      return true;
    }

    function clip(
      name,
      frame = 0,
      fit = null,
      opacity = 1,
      rotation = 0,
      slot = "main",
      composition = "plant"
    ) {
      const lib = assets.libs[composition];

      if (!lib?.[name]) return false;

      const key = composition + ":" + name + ":" + slot;

      if (!clips.has(key)) {
        clips.set(key, new lib[name]());
      }

      const c = clips.get(key);

      c.gotoAndStop(
        Math.floor(Math.max(0, Math.min(c.totalFrames - 1, frame)))
      );

      c.x = c.y = c.regX = c.regY = 0;
      c.scaleX = c.scaleY = W / 1920;
      c.alpha = opacity;
      c.rotation = rotation;

      if (fit) {
        const b = c.getBounds();

        if (!b) return false;

        const [x, y, w, h] = fit;

        const k = Math.min(w / b.width, h / b.height);

        c.regX = b.x + b.width / 2;
        c.regY = b.y + b.height / 2;
        c.scaleX = c.scaleY = k;
        c.x = x + w / 2;
        c.y = y + h / 2;
      }

      root.addChild(c);

      return true;
    }

    function speaker(x, y, size = 32, muted = false) {
      const icon = new cj.Container();

      icon.x = x;
      icon.y = y;
      icon.scaleX = icon.scaleY = size / 40;

      const body = new cj.Shape();

      body.graphics
        .setStrokeStyle(1.3, "round", "round")
        .beginStroke("#204c89")
        .beginLinearGradientFill(
          ["#79c5ff", "#2479cb"],
          [0, 1],
          -14, -16, 15, 16
        )
        .moveTo(-18, -7)
        .lineTo(-10, -7)
        .lineTo(3, -15)
        .lineTo(3, 15)
        .lineTo(-10, 7)
        .lineTo(-18, 7)
        .closePath();

      const shade = new cj.Shape();

      shade.graphics
        .beginFill("rgba(22,73,148,.4)")
        .moveTo(-18, 3)
        .lineTo(-10, 3)
        .lineTo(3, 11)
        .lineTo(3, 15)
        .lineTo(-10, 7)
        .lineTo(-18, 7)
        .closePath();

      icon.addChild(body, shade);

      if (muted) {
        const slash = new cj.Shape();

        slash.graphics
          .setStrokeStyle(3, "round")
          .beginStroke("#bb3848")
          .moveTo(10, -7)
          .lineTo(23, 7)
          .moveTo(23, -7)
          .lineTo(10, 7);

        icon.addChild(slash);
      } else {
        for (let i = 0; i < 3; i++) {
          const wave = new cj.Shape();

          wave.graphics
            .setStrokeStyle(2.1, "round")
            .beginStroke(i === 0 ? "#397fc6" : "#65aee5")
            .arc(2, 0, 8 + i * 5, -0.87, 0.87);

          icon.addChild(wave);
        }
      }

      root.addChild(icon);
    }

    function menuCard(id, label, x, y, animal = false) {
      const glow = 0.35 + 0.3 * (1 + Math.sin(now / 250)) / 2;

      rect(x - 5, y - 5, 222, 140, "rgba(255,222,85," + glow + ")", null, 21);
      rect(x + 5, y + 5, 212, 130, "#a568c7", "#572d81", 22, 2);
      rect(x, y, 212, 130, "#e9b9f3", "#742895", 20, 2);
      rect(x + 5, y + 5, 202, 120, "#f3e5fa", "#b787d4", 16, 1);

      ellipse(x + 76, y + 12, 60, 60, "#a9d5fa", "#8f39b8", 3);

      if (animal) {
        const cat = new cj.Shape();

        cat.x = x + 106;
        cat.y = y + 45;

        cat.graphics
          .setStrokeStyle(1.5)
          .beginStroke("#543779")
          .beginFill("#fffaf2")
          .moveTo(-23, -5)
          .lineTo(-20, -24)
          .lineTo(-6, -12)
          .quadraticCurveTo(0, -15, 7, -12)
          .lineTo(22, -24)
          .lineTo(24, -4)
          .quadraticCurveTo(25, 17, 0, 19)
          .quadraticCurveTo(-22, 17, -23, -5)
          .closePath();

        root.addChild(cat);

        ellipse(x + 90, y + 43, 7, 5, "#493576");
        ellipse(x + 115, y + 43, 7, 5, "#493576");
        ellipse(x + 103, y + 50, 6, 4, "#df93ad");

        line(
          [x + 103, y + 55, x + 106, y + 57, x + 109, y + 55],
          "#543779", 1.3
        );
      } else {
        const stem = new cj.Shape();

        stem.graphics
          .setStrokeStyle(4, "round")
          .beginStroke("#3d7d39")
          .moveTo(0, 21)
          .quadraticCurveTo(-2, 2, 2, -21);

        stem.x = x + 105;
        stem.y = y + 43;

        root.addChild(stem);

        const leaves = new cj.Shape();

        leaves.graphics
          .beginFill("#4d9f48")
          .moveTo(0, 4)
          .quadraticCurveTo(-23, 0, -25, -15)
          .quadraticCurveTo(-5, -16, 0, 4)
          .moveTo(1, -5)
          .quadraticCurveTo(2, -24, 23, -25)
          .quadraticCurveTo(22, -8, 1, -5)
          .moveTo(-1, 13)
          .quadraticCurveTo(10, -2, 24, 1)
          .quadraticCurveTo(17, 17, -1, 13);

        leaves.x = x + 105;
        leaves.y = y + 43;

        root.addChild(leaves);
      }

      text(label, x + 106, y + 98, 23, "#4a2c72", true, 192);

      region(id, x, y, 212, 130);
    }

    function topControls(activity = false) {
      button(
        "mute", "", 1120, 15, 56, 33,
        "#eee3f7", "#4c2a75", 21, "#645084"
      );

      speaker(1147, 31, 29, state().muted);

      if (activity) {
        circle("replay", "↻", 1064, 63, "#68b2ff");
        circle("menu", "×", 1130, 63, "#ff696e");
      }
    }

    function background() {
      const s = state();
      const sun = s.light === "sun";
      const electric = s.light === "electric";

      clip("mcBG", sun ? 1 : electric ? 2 : 0);

      clip(
        "mcBlind",
        sun ? Math.min(14, Math.floor((now - lightAt) / 42)) : 0
      );

      clip(
        "mcBulb",
        electric ? Math.min(6, Math.floor((now - lightAt) / 42)) : 0
      );

      const elapsed = Math.max(0, Math.floor((now - airAt) / 42));

      clip(
        "mcWindow",
        s.air ? elapsed < 6 ? elapsed : 6 + (elapsed - 6) % 24 : 0
      );

      if (phase === "care") {
        if (!s.light) {
          region("sun", 174, 88, 408, 262);
          region("electric", 594, 225, 43, 56);
        }

        if (!s.air) region("window", 993, 136, 95, 174);
      }
    }

    function pot() {
      const s = state();

      ellipse(525, 424, 150, 31, "rgba(63,33,13,.35)");

      const level = waterLevel();
      const excess = level > model.waterRange.waterMax;

      const name =
        s.material === "soil"
          ? excess ? "soilExtraWaterPot" : level > 0 ? "soilMoistPot" : "soilPot"
          : s.material === "pebbles"
            ? excess ? "pebblesExtraWaterPot" : "pebblesDryPot"
            : "emptyPot";

      image(assets.images[name], 515, 290, 170, 158);

      if (s.seed) {
        ellipse(595, 314, 10, 7, "#f0cb85", "#a47039", 1);
      }

      if (s.nutrients && !(pour?.id === "nutrients" && now - pour.at < 1600)) {
        if (!clip("Symbol100", 0, [550, 298, 100, 28], 1, 0, "nutrient-pile")) {
          for (let i = 0; i < 44; i++) {
            ellipse(
              564 + (i * 17) % 70,
              305 + (i * 13) % 20,
              3 + i % 3,
              2 + i % 2,
              i % 4 ? "#372922" : "#e7dfc8"
            );
          }
        }
      }
    }

    function guideIcon(key, x, y) {
      if (key === "material") {
        image(assets.images.emptyPot, x - 20, y - 18, 40, 36);
        return;
      }

      if (key === "light") {
        ellipse(x - 13, y - 13, 26, 26, "#facf48", "#d48839");

        for (let j = 0; j < 12; j++) {
          const a = j * Math.PI / 6;

          line([
            x + Math.cos(a) * 16,
            y + Math.sin(a) * 16,
            x + Math.cos(a) * 21,
            y + Math.sin(a) * 21
          ], "#df9a22", 2);
        }
      } else if (key === "water") {
        const s = new cj.Shape();

        s.graphics
          .beginFill("#73b9f7")
          .beginStroke("#397ca9")
          .moveTo(x, y - 20)
          .quadraticCurveTo(x + 28, y + 9, x, y + 17)
          .quadraticCurveTo(x - 28, y + 9, x, y - 20);

        root.addChild(s);
      } else if (key === "air") {
        for (let i = 0; i < 3; i++) {
          line([
            x - 19, y - 10 + i * 10,
            x + 10, y - 10 + i * 10,
            x + 17, y - 16 + i * 10
          ], "#4594c8", 4);
        }
      } else if (key === "nutrients") {
        if (!nutrientIcon) {
          nutrientIcon = new cj.Shape();
          const p = nutrientIcon.graphics;
          const colors = ["#2c2325", "#3e3032", "#514045", "#68555a", "#867276"];

          p.beginFill("#392e31")
            .moveTo(-29, 13)
            .quadraticCurveTo(-28, 8, -23, 7)
            .quadraticCurveTo(-20, 1, -15, 1)
            .quadraticCurveTo(-12, -6, -7, -7)
            .quadraticCurveTo(-5, -12, -1, -14)
            .quadraticCurveTo(3, -16, 7, -11)
            .quadraticCurveTo(12, -9, 15, -4)
            .quadraticCurveTo(20, -1, 23, 5)
            .quadraticCurveTo(29, 7, 31, 14)
            .quadraticCurveTo(24, 17, 16, 16)
            .quadraticCurveTo(0, 18, -14, 16)
            .quadraticCurveTo(-24, 17, -29, 13).closePath();

          let seed = 79;
          const random = () => {
            seed = (seed * 1664525 + 1013904223) >>> 0;
            return seed / 4294967296;
          };

          for (let i = 0; i < 520; i++) {
            const dy = -15 + random() * 31;
            const halfWidth = 3.5 + 28 * Math.pow((dy + 15) / 31, 0.78);
            const dx = (random() * 2 - 1) * halfWidth + Math.sin(dy * 0.32) * 1.4;
            const w = 0.9 + random() * 1.9;
            const h = 0.7 + random() * 1.6;
            p.beginFill(colors[Math.floor(random() * colors.length)])
              .drawEllipse(dx, dy, w, h);
          }
        }

        nutrientIcon.x = x;
        nutrientIcon.y = y;
        nutrientIcon.alpha = 1;
        root.addChild(nutrientIcon);
      }
    }

    function pourDuration(id) {
      return id === "nutrients" ? 4000 : 1600;
    }

    function guideActive(key) {
      const s = state();
      const pouringNow = id =>
        pour?.id === id && now - pour.at < pourDuration(id);

      if (key === "material") {
        return phase === "material" &&
          (["soil", "pebbles"].includes(drag?.id) ||
            pouringNow("soil") || pouringNow("pebbles"));
      }

      if (phase !== "care") return false;

      switch (key) {
        case "light":
          return ["sun", "electric"].includes(press?.id) ||
            (!!s.light && now - lightAt < (s.light === "sun" ? 15 : 7) * 42);
        case "nutrients":
          return drag?.id === "nutrients" || pouringNow("nutrients");
        case "air":
          return press?.id === "window" ||
            (s.air && now - airAt < 30 * 42);
        case "water":
          return drag?.id === "watering";
        default:
          return false;
      }
    }

    function guide() {
      rect(35, 85, 107, 444, "#e9b8f9", "#533069", 12, 2);
      rect(40, 90, 97, 434, "#f3e5f9", "#ae80d0", 8, 1);

      ["material", "light", "nutrients", "air", "water"].forEach((k, i) => {
        const y = 97 + i * 84;
        const locked = i > 0 && phase !== "care";
        const inactive = locked || (k === "material" && phase !== "material");
        const highlighted = !inactive && guideActive(k);

        if (highlighted) {
          const glow = rect(47, y, 84, 75, null, "#31d6fa", 9, 3);
          glow.shadow = new cj.Shadow("#00c8f5", 0, 0, 8);
        }

        rect(
          47, y, 84, 75,
          inactive ? "#f8f4fa" : "#f2c7fa",
          inactive ? "#e9dbed" : highlighted ? "#24c8ed" : "#80369c",
          9, highlighted ? 3 : 2
        );

        const n = root.numChildren;

        guideIcon(k, 89, y + 27);

        if (inactive) {
          for (let j = n; j < root.numChildren; j++) {
            root.getChildAt(j).alpha = locked ? 0.22 : 0.45;
          }
        }

        if (locked) {
          ellipse(82, y + 24, 16, 13, "#f8d3d6", "#813a42");

          rect(80, y + 30, 19, 15, "#f36e75", "#843442", 3, 1);

          text("•", 89, y + 38, 12, "#843442");
        }

        text(t(k), 89, y + 60, 12, inactive ? "#b0a7b3" : "#382047", true, 76);
      });
    }

    function active(item) {
      return state().phase === "material"
        ? item.drag
        : state().phase === "seed"
          ? !item.drag
          : false;
    }

    function product(item) {
      if (drag?.id === item.id || pour?.id === item.id && now - pour.at < 1600) {
        return;
      }

      const enabled = active(item);
      const opacity = enabled ? 1 : 0.38;

      if (enabled) {
        const a = 0.35 + 0.35 * (1 + Math.sin(now / 220)) / 2;

        rect(
          item.x - 3,
          item.y - 3,
          item.w + 6,
          item.h + 6,
          "rgba(255,222,85," + a + ")",
          "#f3d459", 8, 2
        );
      }

      clip(item.clip, 0, [item.x, item.y, item.w, item.h], opacity, 0, "tray");

      if (enabled) {
        region(
          item.id,
          item.x - 6,
          item.y - 8,
          item.w + 12,
          item.h + 16,
          !!item.drag
        );
      }
    }

    function instruction() {
      const key = state().phase === "material"
        ? "chooseMaterial"
        : state().phase === "seed"
          ? "chooseSeed"
          : "carePrompt";

      rect(366, 23, 478, 51, "#252038", null, 9);
      rect(360, 18, 478, 52, "#e6f7f7", "#513c72", 9, 2);

      speaker(391, 44, 38, state().muted);

      text(t(key), 629, 44, 23, "#4b2b70", true, 399);

      region("narrate", 360, 18, 60, 52);
    }

    function workstation() {
      background();
      guide();
      pot();

      const care = phase === "care";

      if (care) careObjects();
      else items.forEach(product);

      if (drag && drag.id !== "watering") {
        const pos = visualPoint(drag);
        const item = items.find(i => i.id === drag.id);

        if (item) {
          clip(
            item.clip,
            0,
            [pos.x - item.w / 2, pos.y - item.h / 2, item.w, item.h],
            1,
            insidePot(drag) ? 45 : 0,
            "drag"
          );
        } else if (drag.id === "nutrients") {
          clip(
            "mcFertilizerHover",
            0,
            [pos.x - 51, pos.y - 73, 102, 146],
            1,
            insidePot(drag) ? -55 : 0,
            "fertilizer-drag"
          );
        }
      }

      const duration = pourDuration(pour?.id);

      if (pour && now - pour.at < duration) {
        const name = pouring[pour.id];
        const lib = assets.libs.plant;

        if (lib?.[name]) {
          const instance =
            clips.get("plant:" + name + ":pour") || new lib[name]();

          clips.set("plant:" + name + ":pour", instance);

          clip(
            name,
            (instance.totalFrames - 1) * (now - pour.at) / duration,
            null, 1, 0, "pour"
          );
        }
      }

      instruction();
      topControls(true);

      if (phase === "care") {
        button("grow", t("grow"), 520, 590, 160, 52);
      }
    }

    function waterLevel() {
      return Math.min(
        100,
        state().water + (drag?.id === "watering" ? drag.amount || 0 : 0)
      );
    }

    function waterGauge(level, waterMin, waterMax) {
      const scale = W / 1920;
      const x = 1111.9 * scale;
      const y = 364.1 * scale;
      const w = 87.4 * scale;
      const h = 342.3 * scale;
      const trackX = x + 49.95 * scale;
      const trackY = y + 29.55 * scale;
      const trackW = 19.9 * scale;
      const trackH = 285.5 * scale;

      if (!clip("Symbol35", 0, [x, y, w, h], 1, 0, "water-meter")) {
        rect(x + 1.5, y + 2, w - 1, h - 1, "#9733c1", null, 14);
        rect(x, y, w - 1.5, h - 1.5, "#e6aaff", "#80528c", 14, 0.7);
        rect(x + 3, y + 3, w - 7.5, h - 7, "#f2e5f7", "#bb9bc9", 12, 0.7);
        rect(trackX, trackY, trackW, trackH, "#d1b7db", "#9733c1", 0, 0.7);

        for (let i = 0; i <= 21; i++) {
          const tickY = trackY + trackH * i / 21;
          const major = (21 - i) % 4 === 0;
          line([trackX - (major ? 15 : 3), tickY, trackX, tickY], "#9733c1", 0.7);
        }
      }

      if (level > 0) {
        const color = level > waterMax
          ? ["#4eaaff", "#0864ba"]
          : level >= waterMin
            ? ["#8dcc68", "#446708"]
            : ["#ff6d6d", "#c83131"];
        const inset = 0.45;
        const fillHeight = (trackH - inset * 2) * Math.min(100, level) / 100;

        rect(
          trackX + inset, trackY + trackH - inset - fillHeight,
          trackW - inset * 2, fillHeight, color[0], color[1], 0, 0.6
        );
      }
    }

    function careObjects() {
      const s = state();
      const level = waterLevel();
      const { waterMin, waterMax } = model.waterRange;

      if (drag?.id === "watering") {
        const pos = visualPoint(drag);

        if (waterSound) {
          if (!clip("mcWaterCan", 26 + Math.floor(now / 42) % 47, null, 1, 0, "water-pour")) {
            clip("mcWaterCanHover", 0, [pos.x - 103, pos.y - 83, 205, 168], 1, 55, "water-drag");
          }

          for (let i = 0; i < 14; i++) {
            const p = (now / 350 + i / 14) % 1;

            ellipse(
              555 + 43 * p + Math.sin(i * 13) * 7,
              242 + 80 * p,
              3.4, 7,
              "#6ac6ef"
            );
          }
        } else {
          clip("mcWaterCanHover", 0, [pos.x - 103, pos.y - 83, 205, 168], 1, 0, "water-drag");
        }
      } else {
        clip("mcWaterCanHover", 0, [239, 265, 205, 168], 1, 0, "water-rest");

        if (phase === "care") {
          region("watering", 230, 257, 222, 184, true);
        }
      }

      if (drag?.id !== "nutrients" && !(pour?.id === "nutrients" && now - pour.at < pourDuration(pour.id))) {
        clip(
          "mcFertilizerHover",
          0,
          [802, 284, 101, 146],
          s.nutrients ? 0.45 : 1,
          0,
          "fertilizer-rest"
        );

        if (phase === "care" && !s.nutrients) {
          region("nutrients", 791, 274, 123, 166, true);
        }
      }

      if (!level && drag?.id !== "watering") return;

      waterGauge(level, waterMin, waterMax);
    }

    function resultText(result) {
      return t(
        result.kind === "healthy"
          ? "resultHealthy"
          : result.kind === "dry"
            ? "resultDry"
            : result.kind === "overwatered"
              ? "resultOverwatered"
              : "resultStruggling"
      );
    }

    function seedFact() {
      return t(
        state().seed === "tomato"
          ? "factTomato"
          : state().seed === "sunflower"
            ? "factSunflower"
            : "factBean"
      );
    }

    function finalBackground() {
      const s = state();

      if (!clip("mcFinalBG", s.light === "sun" ? 1 : s.light === "electric" ? 2 : 0)) {
        background();
      }

      rect(844, 13, 121, 104, "rgba(96,69,52,.2)", null, 5);
      rect(840, 9, 121, 104, "#f7f4ee", "#a89b92", 5, 1);
      rect(840, 9, 121, 31, "#bd4445", null, 5);

      text(t("monday"), 900.5, 25, 20, "#fff", true, 112);

      for (let j = 0; j <= 5; j++) {
        line([849, 48 + j * 11, 952, 48 + j * 11], "#ccc8c0", 0.8);
      }

      for (let j = 0; j <= 7; j++) {
        line([849 + j * 103 / 7, 48, 849 + j * 103 / 7, 103], "#ccc8c0", 0.8);
      }

      if (!s.light) {
        rect(840, 9, 121, 104, "rgba(59,70,112,.45)", null, 5);
      }

      if (s.air) {
        clip("mcFinalWindow", Math.floor(now / 42) % 24, null, 0.85, 0, "final-air", "plantOutcome");
      }
    }

    function drawGrowthPlant(r, fraction) {
      const frame = Math.floor((r.frames - 1) * fraction);

      if (!clip(r.clip, frame, null, 1, 0, "growth", "plantOutcome")) {
        if (fraction >= 1) {
          image(assets.outcomes?.[r.still], 450, 0, 312.5, 608.75);
        } else {
          pot();
        }
      }
    }

    function healthBar(r, fraction) {
      const value =
        r.kind === "overwatered"
          ? Math.round(40 * Math.sin(Math.PI * fraction))
          : Math.round(r.health * fraction);

      const fill =
        r.kind === "healthy"
          ? "#79bf45"
          : r.kind === "struggling"
            ? "#e0b640"
            : "#de8270";

      rect(387, 616, 426, 45, "#a970cc", "#6e3c8f", 23, 2);
      rect(383, 612, 426, 45, "#f8e8fb", "#c199df", 23, 2);

      text(t("health"), 424, 634, 17, "#4a285e", true, 62);

      rect(468, 624, 319, 21, "#dbc5e5", null, 11);

      if (value > 0) {
        rect(
          468, 624,
          319 * value / 100,
          21,
          fill,
          null,
          Math.min(11, 319 * value / 100)
        );
      }

      text(value + "%", 627, 634, 16, value > 60 ? "#fff" : "#442e59");
    }

    function resultSummary(r) {
      regions = [];

      rect(0, 0, W, H, "rgba(33,26,54,.56)");

      rect(290, 55, 626, 557, "#f0c43e", "#382448", 23);
      rect(279, 55, 626, 557, "#fff2bc", "#765683", 23, 2);

      speaker(316, 83, 36, state().muted);

      region("resultAudio", 292, 60, 52, 49);

      ellipse(863, 69, 29, 29, "#f47579", "#8b4553", 1.5);

      text("×", 877.5, 83.5, 23, "#fff");

      region("dismissSummary", 857, 63, 42, 42);

      text(
        t(r.kind === "healthy" ? "summaryHealthy" : "summaryUnhealthy"),
        592, 103, 31, "#4b2865", true, 480
      );

      image(assets.outcomes?.[r.still], 305, 122, 168, 327.3);

      text(
        t(state().seed === "tomato"
          ? "seedNameTomato"
          : state().seed === "sunflower"
            ? "seedNameSunflower"
            : "seedNameBean"),
        389, 451, 19, "#4a285e", true, 157
      );

      const s = state();

      const waterKey =
        s.water === 0
          ? "waterNone"
          : s.water < model.waterRange.waterMin
            ? "waterLow"
            : s.water > model.waterRange.waterMax
              ? "waterHigh"
              : "waterGood";

      const values = {
        material: t(s.material || "notAdded"),
        light: t(s.light === "sun" ? "sunlight" : s.light === "electric" ? "electricLight" : "noLight"),
        nutrients: t(s.nutrients ? "added" : "notAdded"),
        air: t(s.air ? "windowOpen" : "windowClosed"),
        water: t(waterKey)
      };

      ["material", "light", "water", "nutrients", "air"].forEach((key, i) => {
        const x = 494 + (i % 2) * 190;
        const y = 163 + Math.floor(i / 2) * 87;

        rect(x, y, 177, 70, "#fffbef", "#b49dbd", 9, 1);

        guideIcon(key, x + 22, y + 29);

        text(t(key), x + 96, y + 20, 17, "#3f2857", true, 91);

        text(values[key], x + 97, y + 47, 15, "#624f67", false, 113);

        ellipse(
          x + 147, y - 7, 26, 26,
          r.checks[key] ? "#8fc16e" : "#e68f79",
          r.checks[key] ? "#699a56" : "#af6659",
          1
        );

        mark(x + 160, y + 6, r.checks[key], 8);
      });

      if (r.kind === "healthy") {
        text(seedFact(), 592, 490, 22, "#49285f", true, 550);
      } else {
        const first =
          r.kind === "dry" || r.kind === "overwatered"
            ? "water"
            : r.missing[0];

        const hint =
          r.kind === "overwatered"
            ? "fixWaterHigh"
            : first
              ? "fix" + first[0].toUpperCase() + first.slice(1)
              : "fixMany";

        text(resultText(r), 592, 476, 22, "#7c4537", true, 550);

        text(t(hint), 592, 504, 18, "#4b385e", true, 550);
      }

      button(
        "replay",
        t(r.kind === "healthy" ? "anotherSeed" : "tryAgain"),
        321, 545, 251, 45, "#a9d88b", "#15152b", 20
      );

      button(
        "menu", t("backScience"),
        610, 545, 251, 45, "#bae7f6", "#221a37", 20, "#5598c4"
      );

      topControls();
    }

    function growthScreen() {
      const r = state().result;

      if (!r) return;

      const elapsed = Math.max(0, now - phaseStart);

      if (phase === "shutter") {
        const time = model.shutterMs || 3000;

        if (elapsed < time / 2) {
          background();
          pot();

          rect(0, 0, W, H, "rgba(26,34,77,.34)");
        } else {
          finalBackground();
          drawGrowthPlant(r, 0);
        }

        clip("mcShutter", Math.floor(72 * Math.min(1, elapsed / time)), null, 1, 0, "shutter");

        topControls(true);

        return;
      }

      finalBackground();

      const fraction =
        phase === "growing"
          ? Math.min(1, elapsed / r.durationMs)
          : 1;

      drawGrowthPlant(r, fraction);
      healthBar(r, fraction);

      topControls(true);

      if (phase === "growing") {
        rect(835, 147, 330, 53, "#fff2ce", "#9179a7", 12, 2);

        text(t("growing"), 1000, 174, 22, "#4c2f65", true, 310);
      } else if (phase === "result") {
        rect(820, 147, 350, 94, "#fff2ce", "#9179a7", 12, 2);

        speaker(849, 177, 30, state().muted);

        region("resultAudio", 823, 151, 53, 84);

        const message = text(
          resultText(r),
          1018, 164, 22,
          "#4b2c64",
          true,
          275
        );

        message.textBaseline = "top";
        message.lineWidth = 275;
        message.lineHeight = 26;

        button(
          "showSummary", t("showSummary"),
          897, 604, 263, 53,
          "#a9d88b", "#15152b", 23
        );
      } else {
        resultSummary(r);
      }
    }

    function animalPreview() {
      image(assets.posters.animalIntro, 0, 0, W, H);

      topControls();

      rect(355, 20, 490, 56, "#e6f7f7", "#513c72", 9, 2);

      speaker(388, 48, 34, state().muted);

      text(t("animalPreview"), 611, 48, 26, "#4b2b70", true, 420);

      region("narrate", 355, 20, 64, 56);

      text(t("animalPreviewDetail"), 600, 582, 25, "#fff7df", true, 900);

      button(
        "menu", t("back"),
        460, 611, 280, 46,
        "#bae7f6", "#221a37", 22, "#5598c4"
      );
    }

    function closeVideo() {
      if (!video) return;

      video.onended = video.onerror = null;

      video.pause();
      video.removeAttribute("src");
      video.load();

      video = null;
    }

    function playVideo() {
      if (!video) return;

      videoBlocked = false;

      const current = video;

      current.play().catch(() => {
        if (video === current) videoBlocked = true;
      });
    }

    function startVideo(kind) {
      closeVideo();

      videoBlocked = videoError = false;

      const v = document.createElement("video");

      video = v;

      v.playsInline = true;
      v.preload = "auto";
      v.muted = state().muted;

      v.src = "./common/media/" +
        (kind === "opening"
          ? "MOE_SC3_LO_007_SIM_OA.mp4"
          : kind === "animalIntro"
            ? "AnimalIntroAnim.mp4"
            : "PlantIntroAnim.mp4");

      v.onended = () => {
        if (video === v) action("next");
      };

      v.onerror = () => {
        if (video === v) videoError = true;
      };

      playVideo();
    }

    function movie() {
      image(assets.posters[phase], 0, 0, W, H);

      if (video && !videoError && video.readyState >= 2) {
        image(video, 0, 0, W, H);
      }

      if (videoBlocked && !videoError) {
        button("play", t("play"), 480, 480, 240, 58, "#a9d88b", "#21152a", 22);
      }

      button("next", t("skip") + " ›", 1010, 600, 165, 48, "#bae7f6", "#221a37", 23, "#5598c4");

      topControls();
    }

    function draw() {
      if (destroyed) return;

      now = performance.now();

      regions = [];

      root.removeAllChildren();

      if (!model || !model.ready || model.error) {
        rect(0, 0, W, H, "#211d31");

        text(
          model?.error ? t("error") : t("loading"),
          W / 2,
          H / 2,
          32,
          "#fff",
          true,
          1050
        );

        if (model?.error) {
          button("reload", "Reload", 500, 380, 200, 55);
        }

        stage.update();

        return;
      }

      rect(0, 0, W, H, "#606e9a");

      if (phase === "title") {
        clip("mcLaunchAnim", 71 + Math.floor((now - phaseStart) / 42) % 73);

        text(
          state().lang === "ar" ? "البناء من أجل" : "Building",
          600, 305, 69, "#fff"
        );

        text(
          state().lang === "ar" ? "البقاء" : "for Survival",
          600, 382, 59, "#fff"
        );

        button("start", t("start"), 520, 570, 160, 58);

        topControls();
      } else if (phase === "opening" || phase === "intro" || phase === "animalIntro") {
        movie();
      } else if (phase === "menu") {
        clip("mcPlantIntro", 95 + Math.floor((now - phaseStart) / 42) % 73);

        menuCard("plant", t("growPlant"), 365, 477);
        menuCard("animal", t("keepAnimal"), 623, 477, true);

        topControls();
      } else if (phase === "animalPreview") {
        animalPreview();
      } else if (["shutter", "growing", "result", "summary"].includes(phase)) {
        growthScreen();
      } else {
        workstation();
      }

      if (keyboard && focusId) {
        const focused = regions.find(r => r.id === focusId);

        if (focused) {
          rect(
            focused.x - 4,
            focused.y - 4,
            focused.w + 8,
            focused.h + 8,
            null,
            "#ffe266",
            7,
            4
          );
        }
      }

      stage.update();
    }

    function point(e) {
      const r = canvas.getBoundingClientRect();

      return {
        x: (e.clientX - r.left) * W / r.width,
        y: (e.clientY - r.top) * H / r.height
      };
    }

    function visualPoint(d) {
      return {
        x: d.x + (d.dx || 0),
        y: d.y + (d.dy || 0)
      };
    }

    function updateDragPoint(e) {
      if (!drag) return;

      drag.clientX = e.clientX;
      drag.clientY = e.clientY;

      Object.assign(drag, point(e));
    }

    function insidePot(p) {
      return p.x >= 475 &&
        p.x <= 720 &&
        p.y >= 205 &&
        p.y <= 460;
    }

    function hit(p) {
      return [...regions].reverse().find(
        r =>
          p.x >= r.x &&
          p.x <= r.x + r.w &&
          p.y >= r.y &&
          p.y <= r.y + r.h
      );
    }

    function setWaterSound(active) {
      if (active === waterSound) return;

      waterSound = active;

      action(active ? "water-start" : "water-stop");
    }

    function updateWater(time) {
      const dt = Math.min(100, Math.max(0, time - waterTick));

      waterTick = time;

      if (drag?.id === "watering" && waterSound) {
        drag.amount = Math.min(
          100 - state().water,
          (drag.amount || 0) + dt * 0.030
        );
      }

      const active =
        drag?.id === "watering" &&
        insidePot(drag) &&
        waterLevel() < 100;

      setWaterSound(!!active);
    }

    function finishWater() {
      clearTimeout(keyboardWaterTimer);

      keyboardWaterTimer = 0;

      const amount =
        drag?.id === "watering"
          ? Math.round(drag.amount || 0)
          : 0;

      setWaterSound(false);

      drag = null;

      if (amount > 0) {
        action("water-add", amount);
      }
    }

    function activate(id) {
      if (id === "play") {
        playVideo();
      } else if (id === "watering" && phase === "care" && !drag) {
        drag = {
          id: "watering",
          x: 600,
          y: 340,
          pid: -1,
          amount: 0
        };

        waterTick = performance.now();

        setWaterSound(true);

        keyboardWaterTimer = setTimeout(finishWater, 1150);
      } else {
        action(id);
      }
    }

    function down(e) {
      if (e.button !== 0 || e.isPrimary === false || drag || press) {
        return;
      }

      const p = point(e);
      const r = hit(p);

      if (!r) return;

      e.preventDefault();

      canvas.focus({ preventScroll: true });

      keyboard = false;
      focusId = "";

      canvas.setPointerCapture?.(e.pointerId);

      if (r.draggable) {
        const item = items.find(i => i.id === r.id);

        const cx = item
          ? item.x + item.w / 2
          : r.id === "watering"
            ? 341.5
            : 852.5;

        const cy = item
          ? item.y + item.h / 2
          : r.id === "watering"
            ? 349
            : 357;

        drag = {
          id: r.id,
          x: p.x,
          y: p.y,
          dx: cx - p.x,
          dy: cy - p.y,
          clientX: e.clientX,
          clientY: e.clientY,
          pid: e.pointerId,
          amount: 0
        };

        waterTick = performance.now();
      } else {
        press = {
          id: r.id,
          pid: e.pointerId
        };

        if (r.id === "replay" || r.id === "menu") {
          draw();
        }
      }
    }

    function move(e) {
      const p = point(e);

      canvas.style.cursor = drag
        ? "grabbing"
        : hit(p)
          ? "pointer"
          : "default";

      if (drag && drag.pid === e.pointerId) {
        updateDragPoint(e);

        if (drag.id === "watering") {
          updateWater(performance.now());
        }
      }
    }

    function up(e) {
      const p = point(e);
      const r = hit(p);

      if (drag?.pid === e.pointerId) {
        const item = drag;

        if (item.id === "watering") {
          updateDragPoint(e);
          updateWater(performance.now());
          finishWater();
        } else {
          drag = null;

          if (
            insidePot(p) &&
            (
              items.some(i => i.id === item.id && active(i)) ||
              item.id === "nutrients" &&
              phase === "care" &&
              !state().nutrients
            )
          ) {
            activate(item.id);
          }
        }
      } else if (press?.pid === e.pointerId) {
        const item = press;

        press = null;

        if (item.id === "replay" || item.id === "menu") {
          draw();
        }

        if (r?.id === item.id) {
          activate(item.id);
        }
      }

      if (canvas.hasPointerCapture?.(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }

      canvas.style.cursor = "default";
    }

    function cancel(e) {
      if (
        e?.pointerId != null &&
        e.pointerId !== drag?.pid &&
        e.pointerId !== press?.pid
      ) {
        return;
      }

      if (drag?.id === "watering") {
        finishWater();
      }

      drag = press = null;

      canvas.style.cursor = "default";
    }

    function key(e) {
      if (!regions.length || drag) return;

      if (
        ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp", "Enter", " "]
          .includes(e.key)
      ) {
        e.preventDefault();

        keyboard = true;

        let i = regions.findIndex(r => r.id === focusId);

        if (e.key === "Enter" || e.key === " ") {
          if (i < 0) i = 0;

          focusId = regions[i].id;

          activate(focusId);
        } else {
          const step =
            e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1;

          focusId = regions[
            (
              i < 0
                ? step === 1 ? 0 : regions.length - 1
                : i + step + regions.length
            ) % regions.length
          ].id;
        }
      }
    }

    function tick(time) {
      if (destroyed) return;

      if (drag && drag.pid !== -1) {
        Object.assign(drag, point(drag));
      }

      if (drag?.id === "watering") {
        updateWater(time);
      }

      if (time - last >= 1000 / (drag ? 60 : model?.fps || 30)) {
        last = time;

        draw();
      }

      raf = requestAnimationFrame(tick);
    }

    const listeners = {
      pointerdown: down,
      pointermove: move,
      pointerup: up,
      pointercancel: cancel,
      lostpointercapture: cancel,
      keydown: key
    };

    Object.entries(listeners).forEach(([name, fn]) => {
      canvas.addEventListener(name, fn);
    });

    g.addEventListener("blur", cancel);

    raf = requestAnimationFrame(tick);

    return {
      render(next) {
        const previous = model?.state;

        model = next;

        const stamp = performance.now();

        if (next.state.light && next.state.light !== previous?.light) {
          lightAt = stamp;
        }

        if (next.state.air && !previous?.air) {
          airAt = stamp;
        }

        if (
          next.state.nutrients &&
          !previous?.nutrients &&
          next.state.phase === "care"
        ) {
          pour = {
            id: "nutrients",
            at: stamp
          };
        }

        const nextPhase = next.state.phase;

        if (nextPhase !== phase) {
          phase = nextPhase;

          phaseStart = performance.now();

          setWaterSound(false);

          clearTimeout(keyboardWaterTimer);

          drag = press = pour = null;

          focusId = "";

          if (
            next.ready &&
            (
              phase === "opening" ||
              phase === "intro" ||
              phase === "animalIntro"
            )
          ) {
            startVideo(phase);
          } else {
            closeVideo();
          }
        } else if (video) {
          video.muted = next.state.muted;
        }

        if (next.state.revision !== revision) {
          revision = next.state.revision;

          if (next.state.pending) {
            const id =
              phase === "material"
                ? next.state.material
                : next.state.seed;

            if (id) {
              pour = {
                id,
                at: performance.now()
              };
            }
          }
        }

        draw();
      },

      destroy() {
        destroyed = true;

        setWaterSound(false);

        clearTimeout(keyboardWaterTimer);

        cancelAnimationFrame(raf);

        closeVideo();

        g.removeEventListener("blur", cancel);

        Object.entries(listeners).forEach(([name, fn]) => {
          canvas.removeEventListener(name, fn);
        });

        stage.removeAllChildren();

        stage.update();
      }
    };
  }

  g.BuildForSurvival = { create };

})(window);