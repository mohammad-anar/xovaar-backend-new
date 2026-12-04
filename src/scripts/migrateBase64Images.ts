import fs from "fs";
import path from "path";
import prisma from "../config/prisma";

const UPLOADS_DIR = path.join(process.cwd(), "uploads");

function saveBase64ToFile(dataUrl: string, prefix: string): string | null {
  const match = dataUrl.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (!match) return null;

  let ext = match[1].toLowerCase();
  if (ext === "jpeg") ext = "jpg";
  if (ext === "svg+xml") ext = "svg";

  const buffer = Buffer.from(match[2], "base64");
  const filename = `${prefix}-${Date.now()}-${Math.round(Math.random() * 1e9)}.${ext}`;
  const filePath = path.join(UPLOADS_DIR, filename);

  fs.writeFileSync(filePath, buffer);
  return `/uploads/${filename}`;
}

async function migrate() {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }

  console.log("Scanning products for base64 images...");
  const products = await prisma.product.findMany();
  let migratedProducts = 0;

  for (const product of products) {
    let changed = false;
    let nextImageUrl = product.imageUrl;

    if (nextImageUrl && nextImageUrl.startsWith("data:image/")) {
      const saved = saveBase64ToFile(nextImageUrl, "product");
      if (saved) {
        nextImageUrl = saved;
        changed = true;
      }
    }

    const nextImages: string[] = [];
    for (const img of product.images || []) {
      if (img && img.startsWith("data:image/")) {
        const saved = saveBase64ToFile(img, "product");
        if (saved) {
          nextImages.push(saved);
          changed = true;
          continue;
        }
      }
      nextImages.push(img);
    }

    if (changed) {
      await prisma.product.update({
        where: { id: product.id },
        data: {
          imageUrl: nextImageUrl,
          images: nextImages,
        },
      });
      migratedProducts++;
      console.log(`Migrated product ${product.id} (${product.title})`);
    }
  }

  console.log("Scanning banners for base64 images...");
  const banners = await prisma.banner.findMany();
  let migratedBanners = 0;

  for (const banner of banners) {
    let changed = false;
    let nextImageUrl = banner.imageUrl;
    let nextProductImage = banner.productImage;

    if (nextImageUrl && nextImageUrl.startsWith("data:image/")) {
      const saved = saveBase64ToFile(nextImageUrl, "banner");
      if (saved) {
        nextImageUrl = saved;
        changed = true;
      }
    }

    if (nextProductImage && nextProductImage.startsWith("data:image/")) {
      const saved = saveBase64ToFile(nextProductImage, "banner-prod");
      if (saved) {
        nextProductImage = saved;
        changed = true;
      }
    }

    if (changed) {
      await prisma.banner.update({
        where: { id: banner.id },
        data: {
          imageUrl: nextImageUrl,
          productImage: nextProductImage,
        },
      });
      migratedBanners++;
      console.log(`Migrated banner ${banner.id} (${banner.title})`);
    }
  }

  console.log(`Migration complete. Products migrated: ${migratedProducts}, Banners migrated: ${migratedBanners}`);
}

migrate()
  .catch((err) => {
    console.error("Migration failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
