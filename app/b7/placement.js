// Moebius B7: where a new document window goes. Always on the primary monitor: centred, or cascading
// 30 px from the previous window while that cascade stays inside the primary monitor's work area.
// (Upstream cascades from wherever the last window was, so one window on a second screen pulled every
// new one there, even when B7 Studio and the pointer were on the primary monitor.)
const STEP = 30;

function place_window({work_area, size, last}) {
    const centre = {
        x: work_area.x + Math.max(0, Math.floor((work_area.width - size.width) / 2)),
        y: work_area.y + Math.max(0, Math.floor((work_area.height - size.height) / 2)),
    };
    if (!last) return centre;
    const [x, y] = [last[0] + STEP, last[1] + STEP];
    const fits = last[0] >= work_area.x && last[1] >= work_area.y
        && x + size.width <= work_area.x + work_area.width && y + size.height <= work_area.y + work_area.height;
    return fits ? {x, y} : centre;
}

module.exports = {place_window};
