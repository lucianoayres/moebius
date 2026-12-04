const test = require("node:test");
const assert = require("node:assert/strict");
const {place_window} = require("../../app/b7/placement");

// The owner's desk: laptop screen at x 0, the primary monitor (HDMI) at x 1920 with a 27 px top bar.
const primary = {x: 1920, y: 27, width: 1920, height: 1053};
const size = {width: 1280, height: 800};

test("the first window is centred on the primary monitor", () => {
    assert.deepEqual(place_window({work_area: primary, size}), {x: 1920 + 320, y: 27 + 126});
});

test("the next window cascades from the previous one while it stays on the primary monitor", () => {
    assert.deepEqual(place_window({work_area: primary, size, last: [2240, 153]}), {x: 2270, y: 183});
});

test("a previous window on another monitor never pulls the new one there", () => {
    assert.deepEqual(place_window({work_area: primary, size, last: [420, 270]}), {x: 2240, y: 153});
    assert.deepEqual(place_window({work_area: primary, size, last: [4000, 100]}), {x: 2240, y: 153});
});

test("when the cascade would run off the primary monitor it starts again in the centre", () => {
    assert.deepEqual(place_window({work_area: primary, size, last: [2400, 260]}), {x: 2240, y: 153});
    assert.deepEqual(place_window({work_area: primary, size, last: [2620, 100]}), {x: 2240, y: 153});
});

test("a monitor smaller than the window: top-left corner of the work area", () => {
    assert.deepEqual(place_window({work_area: {x: 0, y: 0, width: 1024, height: 700}, size}), {x: 0, y: 0});
});
