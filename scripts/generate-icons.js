const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const sizes = [72, 96, 128, 144, 152, 192, 384, 512];
const iconsDir = path.join(__dirname, '../public/icons');

// SVG template for icon
const createIconSvg = (size, maskable = false) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#FF7F50"/>
      <stop offset="100%" style="stop-color:#FF5A5F"/>
    </linearGradient>
  </defs>
  <rect width="${size}" height="${size}" ${maskable ? '' : `rx="${Math.round(size * 0.18)}"`} fill="url(#bg)"/>
  <text x="${size / 2}" y="${size * 0.62}" font-family="Arial, sans-serif" font-size="${Math.round(size * 0.35)}" font-weight="700" fill="white" text-anchor="middle">
    LPQ
  </text>
</svg>
`;

async function generateIcons() {
  // Ensure icons directory exists
  if (!fs.existsSync(iconsDir)) {
    fs.mkdirSync(iconsDir, { recursive: true });
  }

  console.log('Generating PWA icons...');

  for (const size of sizes) {
    const svg = Buffer.from(createIconSvg(size, false));
    const outputPath = path.join(iconsDir, `icon-${size}.png`);
    
    await sharp(svg)
      .resize(size, size)
      .png()
      .toFile(outputPath);
    
    console.log(`✓ Generated icon-${size}.png`);
  }

  // Generate maskable icons
  for (const size of [192, 512]) {
    const svg = Buffer.from(createIconSvg(size, true));
    const outputPath = path.join(iconsDir, `icon-maskable-${size}.png`);
    
    await sharp(svg)
      .resize(size, size)
      .png()
      .toFile(outputPath);
    
    console.log(`✓ Generated icon-maskable-${size}.png`);
  }

  console.log('\\nAll icons generated successfully!');
}

generateIcons().catch(console.error);

