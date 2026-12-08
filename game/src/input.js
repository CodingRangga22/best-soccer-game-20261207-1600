// Sunset Strikers - keyboard and mouse input.
// Clicks are converted from screen space back into pitch coordinates,
// undoing both the broadcast camera zoom and the perspective projection.

var Input = { keys: {}, pressed: {}, clicked: false, clickX: 0, clickY: 0, mouseX: PITCH_CX, mouseY: PITCH_CY };

// Convert a mouse event into pitch coordinates, undoing both the
// broadcast camera zoom and the perspective projection (the exact
// conversion clicks have always used).
function mouseToPitch(canvas, e) {
  var rect = canvas.getBoundingClientRect();
  var rawX = (e.clientX - rect.left) * (CANVAS_W / rect.width);
  var rawY = (e.clientY - rect.top) * (CANVAS_H / rect.height);
  // Undo the camera zoom around its focus point.
  rawX = CamState.fx + (rawX - CamState.fx) / CamState.z;
  rawY = CamState.fy + (rawY - CamState.fy) / CamState.z;
  // Undo the perspective projection.
  var s = (rawY - VIEW_TOP) / (VIEW_BOTTOM - VIEW_TOP);
  s = s < 0 ? 0 : s > 1.02 ? 1.02 : s;
  return {
    x: CANVAS_W / 2 + (rawX - CANVAS_W / 2) / halfScaleAt(s),
    y: PITCH.y + Math.pow(s, 1 / VIEW_EXP) * PITCH.h
  };
}

function initInput(canvas) {
  window.addEventListener('keydown', function (e) {
    if (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'Space') {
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
    var pt = mouseToPitch(canvas, e);
    Input.clickX = pt.x;
    Input.clickY = pt.y;
    Input.mouseX = pt.x;
    Input.mouseY = pt.y;
    Input.clicked = true;
  });
  // Continuous mouse position in pitch coordinates, for the corner
  // kick target ring.
  canvas.addEventListener('mousemove', function (e) {
    var pt = mouseToPitch(canvas, e);
    Input.mouseX = pt.x;
    Input.mouseY = pt.y;
  });
}

// Current held movement direction, diagonals normalized.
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

// True only on the first frame a key goes down.
function keyPressed(code) {
  return !!Input.pressed[code];
}

function clearPressed() {
  Input.pressed = {};
}

function sprintHeld() {
  return !!(Input.keys.ShiftLeft || Input.keys.ShiftRight);
}
