/**
 * Seeds a small but relationally interesting e-commerce dataset:
 * 25 customers, 15 products across 4 categories, ~120 orders with
 * 1-4 line items each. Enough variety that "top customers", "revenue
 * by category", and "month over month" style questions have a real
 * answer, not just one obvious row.
 */
import { PrismaClient, OrderStatus } from "@prisma/client";

const prisma = new PrismaClient();

const COUNTRIES = ["US", "IN", "UK", "DE", "CA", "AU"];
const CATEGORIES = ["Electronics", "Home", "Apparel", "Books"];

const PRODUCTS: { name: string; category: string; priceCents: number }[] = [
  { name: "Wireless Earbuds", category: "Electronics", priceCents: 7999 },
  { name: "Mechanical Keyboard", category: "Electronics", priceCents: 12999 },
  { name: "4K Monitor", category: "Electronics", priceCents: 34999 },
  { name: "USB-C Hub", category: "Electronics", priceCents: 3999 },
  { name: "Standing Desk", category: "Home", priceCents: 29999 },
  { name: "Ergonomic Chair", category: "Home", priceCents: 24999 },
  { name: "Desk Lamp", category: "Home", priceCents: 4499 },
  { name: "Throw Blanket", category: "Home", priceCents: 3499 },
  { name: "Cotton T-Shirt", category: "Apparel", priceCents: 1999 },
  { name: "Running Shoes", category: "Apparel", priceCents: 8999 },
  { name: "Denim Jacket", category: "Apparel", priceCents: 6499 },
  { name: "Wool Beanie", category: "Apparel", priceCents: 1499 },
  { name: "Atomic Habits", category: "Books", priceCents: 1699 },
  { name: "Designing Data-Intensive Apps", category: "Books", priceCents: 3999 },
  { name: "Sapiens", category: "Books", priceCents: 1899 },
];

const FIRST_NAMES = ["Aarav", "Priya", "Liam", "Emma", "Noah", "Olivia", "Ravi", "Sana", "Ethan", "Ava", "Kabir", "Zoe", "Mateo", "Lily", "Arjun", "Mia", "Leo", "Nora", "Dev", "Ivy", "Sam", "Riya", "Owen", "Ella", "Vikram"];

function rand<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
function randomDateWithinLastMonths(months: number) {
  const now = Date.now();
  const past = now - months * 30 * 24 * 60 * 60 * 1000;
  return new Date(past + Math.random() * (now - past));
}

async function main() {
  console.log("Clearing existing data...");
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.product.deleteMany();
  await prisma.customer.deleteMany();

  console.log("Seeding products...");
  const products = await Promise.all(
    PRODUCTS.map((p) => prisma.product.create({ data: p }))
  );

  console.log("Seeding customers...");
  const customers = await Promise.all(
    FIRST_NAMES.map((name, i) =>
      prisma.customer.create({
        data: {
          name: `${name} ${["Sharma", "Patel", "Smith", "Johnson", "Lee", "Garcia"][i % 6]}`,
          email: `${name.toLowerCase()}${i}@example.com`,
          country: rand(COUNTRIES),
          signedUpAt: randomDateWithinLastMonths(18),
        },
      })
    )
  );

  console.log("Seeding orders + order items...");
  for (let i = 0; i < 120; i++) {
    const customer = rand(customers);
    const itemCount = randInt(1, 4);
    const chosenProducts = Array.from({ length: itemCount }, () => rand(products));
    const status =
      Math.random() < 0.08
        ? OrderStatus.REFUNDED
        : Math.random() < 0.04
        ? OrderStatus.CANCELLED
        : OrderStatus.COMPLETED;

    await prisma.order.create({
      data: {
        customerId: customer.id,
        status,
        createdAt: randomDateWithinLastMonths(9),
        items: {
          create: chosenProducts.map((p) => ({
            productId: p.id,
            quantity: randInt(1, 3),
            unitPriceCents: p.priceCents,
          })),
        },
      },
    });
  }

  console.log(`Done: ${products.length} products, ${customers.length} customers, 120 orders.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
