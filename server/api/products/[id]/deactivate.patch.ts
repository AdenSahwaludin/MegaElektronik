import { getPrismaClient } from "../../../utils/prisma";

const prisma = getPrismaClient();

// Menonaktifkan produk yang stoknya sudah habis (stok <= 0)
export default defineEventHandler(async (event) => {
  const productId = parseInt(getRouterParam(event, "id") || "", 10);
  if (isNaN(productId)) {
    throw createError({ statusCode: 400, statusMessage: "ID produk tidak valid" });
  }

  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) {
    throw createError({ statusCode: 404, statusMessage: "Produk tidak ditemukan" });
  }
  if (product.stock > 0) {
    throw createError({
      statusCode: 400,
      statusMessage: `Stok produk masih ${product.stock}, nggak bisa dinonaktifkan`,
    });
  }

  const updated = await prisma.product.update({
    where: { id: productId },
    data: { isActive: false },
  });

  return { success: true, product: updated };
});
