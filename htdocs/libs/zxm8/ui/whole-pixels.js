// whole-pixels.js — sizes the player's canvas so that every pixel of the
// machine covers a whole number of device pixels, all of them the same: the
// largest whole multiple of the picture that fits the box, placed on a device
// pixel. Only a box smaller than the picture itself gets a fractional scale.
//
//   const fit = fitWholePixels(canvas, box);
//   fit.setPicture(352, 296);     // the picture in the machine's own pixels
//   fit.setPicture(320, 240, 2);  // its finest pixel is half of one (Timex
//                                 // hi-res, SAM mode 3): keep the multiple even
//   fit.destroy();

// The multiple of the picture for a box of boxW x boxH device pixels: the
// largest whole one that fits, a multiple of step where one fits; a fraction
// below 1 when not even the picture itself fits.
export function wholeScale(picW, picH, boxW, boxH, step = 1) {
    const most = Math.min(boxW / picW, boxH / picH);
    const whole = Math.floor(most);
    if (whole < 1) return most > 0 ? most : 1;
    return whole >= step ? whole - (whole % step) : whole;
}

export function fitWholePixels(canvas, box) {
    let picW = 0, picH = 0, step = 1;
    canvas.style.position = 'absolute';

    function fit() {
        if (!picW || !picH) return;
        const dpr = window.devicePixelRatio || 1;
        // the box's exact size: clientWidth rounds, and a box half a pixel
        // smaller than that would crop the picture's last column
        const rect = box.getBoundingClientRect();
        const boxW = Math.floor(rect.width * dpr);
        const boxH = Math.floor(rect.height * dpr);
        if (!boxW || !boxH) return;
        const scale = wholeScale(picW, picH, boxW, boxH, step);
        const w = Math.round(picW * scale), h = Math.round(picH * scale);
        canvas.style.width = `${w / dpr}px`;
        canvas.style.height = `${h / dpr}px`;
        canvas.style.left = `${Math.floor((boxW - w) / 2) / dpr}px`;
        canvas.style.top = `${Math.floor((boxH - h) / 2) / dpr}px`;
    }

    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null;
    if (observer) observer.observe(box);
    // the device pixel ratio changes with the page's zoom, the box need not
    window.addEventListener('resize', fit);

    return {
        setPicture(w, h, s = 1) {
            if (w === picW && h === picH && s === step) return;
            picW = w; picH = h; step = s;
            fit();
        },
        destroy() {
            if (observer) observer.disconnect();
            window.removeEventListener('resize', fit);
        },
    };
}
