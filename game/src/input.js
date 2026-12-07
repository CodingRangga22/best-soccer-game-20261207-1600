// Sunset Strikers - masukan keyboard dan mouse.
// keys menahan tombol yang sedang ditekan, pressed hanya menyala satu frame
// tepat saat tombol mulai ditekan (untuk aksi sekali tekan seperti umpan).

var Input = {
  keys: {},
  pressed: {},
  clicked: false,
  clickX: 0,
  clickY: 0
};

// Pasang pendengar ke jendela dan kanvas. Klik diterjemahkan balik dari
// koordinat layar ke koordinat dunia dengan membalik proyeksi perspektif,
// jadi umpan klik mendarat persis di titik yang dilihat pemain.
function initInput(canvas) {
  window.addEventListener('keydown', function (e) {
    if (e.code === 'ArrowLeft' || e.code === 'ArrowRight' ||
        e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'Space') {
      e.preventDefault();
    }
    if (!Input.keys[e.code]) Input.pressed[e.code] = true;
    Input.keys[e.code] = true;
  });
  window.addEventListener('keyup', function (e) {
    Input.keys[e.code] = false;
  });
  window.addEventListener('blur', function () {
    Input.keys = {};
  });
  canvas.addEventListener('mousedown', function (e) {
    var rect = canvas.getBoundingClientRect();
    var rawX = (e.clientX - rect.left) * (CANVAS_W / rect.width);
    var rawY = (e.clientY - rect.top) * (CANVAS_H / rect.height);
    var s = clamp((rawY - VIEW_TOP) / (VIEW_BOTTOM - VIEW_TOP), 0, 1.02);
    Input.clickY = PITCH.y + Math.pow(s, 1 / VIEW_EXP) * PITCH.h;
    Input.clickX = CANVAS_W / 2 + (rawX - CANVAS_W / 2) / halfScaleAt(s);
    Input.clicked = true;
  });
}

// Arah gerak dari WASD atau tombol panah, dinormalkan supaya diagonal
// tidak lebih cepat dari lurus.
function moveDirection() {
  var dx = 0;
  var dy = 0;
  if (Input.keys.KeyA || Input.keys.ArrowLeft) dx -= 1;
  if (Input.keys.KeyD || Input.keys.ArrowRight) dx += 1;
  if (Input.keys.KeyW || Input.keys.ArrowUp) dy -= 1;
  if (Input.keys.KeyS || Input.keys.ArrowDown) dy += 1;
  if (dx !== 0 && dy !== 0) {
    var inv = 1 / Math.sqrt(2);
    dx *= inv;
    dy *= inv;
  }
  return { x: dx, y: dy };
}

// True hanya pada frame pertama tombol ditekan.
function keyPressed(code) {
  return !!Input.pressed[code];
}

// Dipanggil di akhir setiap frame untuk membersihkan status sekali tekan.
function clearPressed() {
  Input.pressed = {};
}

// Shift kiri atau kanan sedang ditahan.
function sprintHeld() {
  return !!(Input.keys.ShiftLeft || Input.keys.ShiftRight);
}
