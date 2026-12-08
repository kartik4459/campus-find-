export function extractImageFeatures(dataUrl: string) {
    return new Promise<unknown>((resolve) => {
        let image = new Image();
        image.onload = function() {
            let canvas = document.createElement("canvas");
            let size = 32;
            canvas.width = size;
            canvas.height = size;
            let context = canvas.getContext("2d", { willReadFrequently: true });
            if (!context) {
                resolve(null);
                return;
            }

            context.drawImage(image, 0, 0, size, size);
            let pixels = context.getImageData(0, 0, size, size).data;
            let histogram = new Array(16).fill(0);
            let grayscale = new Array(size * size).fill(0);
            let totalBrightness = 0;

            for (let pixelIndex = 0; pixelIndex < size * size; pixelIndex++) {
                let offset = pixelIndex * 4;
                let red = pixels[offset];
                let green = pixels[offset + 1];
                let blue = pixels[offset + 2];
                let brightness = (red * 0.299 + green * 0.587 + blue * 0.114) / 255;
                let colorBin = (Math.floor(red / 128) * 8) + (Math.floor(green / 128) * 4) + (Math.floor(blue / 128) * 2) + (brightness >= 0.5 ? 1 : 0);
                histogram[colorBin]++;
                grayscale[pixelIndex] = brightness;
                totalBrightness += brightness;
            }

            let averageBrightness = totalBrightness / grayscale.length;
            let perceptualHash = "";
            let edgeStrength = 0;
            for (let row = 0; row < size; row++) {
                for (let column = 0; column < size; column++) {
                    let pixelIndex = row * size + column;
                    perceptualHash += grayscale[pixelIndex] >= averageBrightness ? "1" : "0";
                    if (column > 0) edgeStrength += Math.abs(grayscale[pixelIndex] - grayscale[pixelIndex - 1]);
                    if (row > 0) edgeStrength += Math.abs(grayscale[pixelIndex] - grayscale[pixelIndex - size]);
                }
            }

            resolve({
                histogram: histogram.map(value => value / grayscale.length),
                perceptualHash: perceptualHash,
                edgeStrength: edgeStrength / (size * size * 2),
                aspectRatio: image.width / image.height,
                averageBrightness: averageBrightness
            });
        };
        image.onerror = () => resolve(null);
        image.src = dataUrl;
    });
}

export function getDefaultImage(cat: string) {
    if (cat === "Bags") return "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=600&q=80";
    if (cat === "Electronics") return "https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=600&q=80";
    if (cat === "Wallets") return "https://images.unsplash.com/photo-1627123424574-724758594e93?auto=format&fit=crop&w=600&q=80";
    return "https://images.unsplash.com/photo-1584438784894-089d6a62b8fa?auto=format&fit=crop&w=600&q=80";
}
