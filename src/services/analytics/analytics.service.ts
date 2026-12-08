import prisma from "../../config/prisma";
import { OrderStatus, UserRole } from "@prisma/client";

const VALID_REVENUE_EXCLUDED: OrderStatus[] = [
  OrderStatus.CANCELED,
  OrderStatus.RETURNED,
];

const getDashboardOverview = async () => {
  const now = new Date();

  const sevenDaysAgo = new Date(now);
  sevenDaysAgo.setHours(0, 0, 0, 0);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

  const thirtyDaysAgo = new Date(now);
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const sixtyDaysAgo = new Date(now);
  sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60);

  const [
    totalOrders,
    pendingOrders,
    revenueAgg,
    lowStockProducts,
    recentOrders,
    allOrderStatuses,
    weeklyOrders,
    current30Rev,
    prev30Rev,
    totalCustomers,
    orderItems,
  ] = await Promise.all([
    prisma.order.count(),
    prisma.order.count({ where: { status: OrderStatus.PENDING } }),
    prisma.order.aggregate({
      where: { status: { notIn: VALID_REVENUE_EXCLUDED } },
      _sum: { total: true },
    }),
    prisma.product.count({
      where: {
        isDeleted: false,
        OR: [{ inStock: false }, { stockQuantity: { lt: 5 } }],
      },
    }),
    prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      include: {
        items: true,
        invoice: true,
      },
    }),
    prisma.order.groupBy({
      by: ["status"],
      _count: { status: true },
    }),
    prisma.order.findMany({
      where: { createdAt: { gte: sevenDaysAgo } },
      select: { total: true, status: true, createdAt: true },
    }),
    prisma.order.aggregate({
      where: {
        createdAt: { gte: thirtyDaysAgo },
        status: { notIn: VALID_REVENUE_EXCLUDED },
      },
      _sum: { total: true },
    }),
    prisma.order.aggregate({
      where: {
        createdAt: { gte: sixtyDaysAgo, lt: thirtyDaysAgo },
        status: { notIn: VALID_REVENUE_EXCLUDED },
      },
      _sum: { total: true },
    }),
    prisma.user.count({ where: { role: UserRole.CUSTOMER } }),
    prisma.orderItem.findMany({
      where: {
        order: { status: { notIn: VALID_REVENUE_EXCLUDED } },
        productId: { not: null },
      },
      select: {
        productId: true,
        quantity: true,
        price: true,
      },
    }),
  ]);

  const totalRevenue = revenueAgg._sum.total ?? 0;

  // 30-day revenue growth vs prior 30 days
  const cur30 = current30Rev._sum.total ?? 0;
  const prev30 = prev30Rev._sum.total ?? 0;
  const revenueGrowthPercent =
    prev30 > 0 ? Number((((cur30 - prev30) / prev30) * 100).toFixed(1)) : cur30 > 0 ? 100 : 0;

  // Build 7-day chronological weekly trend
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const weeklyMap = new Map<string, { day: string; date: string; revenue: number; orders: number }>();
  for (let i = 0; i < 7; i++) {
    const d = new Date(sevenDaysAgo);
    d.setDate(sevenDaysAgo.getDate() + i);
    const key = d.toISOString().slice(0, 10);
    weeklyMap.set(key, {
      day: dayNames[d.getDay()],
      date: key,
      revenue: 0,
      orders: 0,
    });
  }

  for (const order of weeklyOrders) {
    const key = new Date(order.createdAt).toISOString().slice(0, 10);
    const bucket = weeklyMap.get(key);
    if (bucket) {
      bucket.orders += 1;
      if (!VALID_REVENUE_EXCLUDED.includes(order.status)) {
        bucket.revenue += order.total;
      }
    }
  }
  const weeklyTrend = Array.from(weeklyMap.values());

  // Build Order Fulfillment Ratio from real status counts
  const statusMap: Record<string, number> = {};
  for (const row of allOrderStatuses) {
    statusMap[row.status] = row._count.status;
  }

  const deliveredCount = statusMap[OrderStatus.DELIVERED] || 0;
  const inTransitCount =
    (statusMap[OrderStatus.SHIPPED] || 0) + (statusMap[OrderStatus.OUT_FOR_DELIVERY] || 0);
  const processingCount =
    (statusMap[OrderStatus.CONFIRMED] || 0) +
    (statusMap[OrderStatus.PROCESSING] || 0) +
    (statusMap[OrderStatus.MANUAL] || 0) +
    (statusMap[OrderStatus.HOLD] || 0);
  const pendingCount = statusMap[OrderStatus.PENDING] || 0;
  const canceledReturnedCount =
    (statusMap[OrderStatus.CANCELED] || 0) + (statusMap[OrderStatus.RETURNED] || 0);

  const safeTotal = totalOrders || 1;
  const orderStatusBreakdown = [
    { name: "Delivered", count: deliveredCount, color: "#10b981" },
    { name: "In Transit", count: inTransitCount, color: "#3b82f6" },
    { name: "Processing", count: processingCount, color: "#f59e0b" },
    { name: "Pending", count: pendingCount, color: "#6366f1" },
    { name: "Canceled / Returned", count: canceledReturnedCount, color: "#ef4444" },
  ]
    .filter((item) => item.count > 0)
    .map((item) => ({
      ...item,
      value: Math.round((item.count / safeTotal) * 100),
    }));

  // Aggregate Top Selling Products
  const productSalesMap = new Map<string, { soldUnits: number; revenue: number }>();
  for (const item of orderItems) {
    if (!item.productId) continue;
    const prev = productSalesMap.get(item.productId) || { soldUnits: 0, revenue: 0 };
    prev.soldUnits += item.quantity;
    prev.revenue += item.price * item.quantity;
    productSalesMap.set(item.productId, prev);
  }

  const sortedProductIds = Array.from(productSalesMap.entries())
    .sort((a, b) => b[1].soldUnits - a[1].soldUnits)
    .slice(0, 5)
    .map(([id]) => id);

  let topProducts: Array<{
    id: string;
    title: string;
    subCategory: string;
    price: number;
    imageUrl: string;
    inStock: boolean;
    stockQuantity: number;
    soldUnits: number;
    revenue: number;
  }> = [];

  if (sortedProductIds.length > 0) {
    const dbProducts = await prisma.product.findMany({
      where: { id: { in: sortedProductIds }, isDeleted: false },
      select: {
        id: true,
        title: true,
        subCategory: true,
        price: true,
        imageUrl: true,
        inStock: true,
        stockQuantity: true,
      },
    });
    const byId = new Map(dbProducts.map((p) => [p.id, p]));
    topProducts = sortedProductIds
      .map((id) => {
        const p = byId.get(id);
        const stats = productSalesMap.get(id);
        if (!p || !stats) return null;
        return {
          ...p,
          soldUnits: stats.soldUnits,
          revenue: stats.revenue,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }

  return {
    totalRevenue,
    revenueGrowthPercent,
    totalOrders,
    pendingOrders,
    lowStockCount: lowStockProducts,
    totalCustomers,
    weeklyTrend,
    orderStatusBreakdown,
    recentOrders,
    topProducts,
  };
};

const getSalesAnalytics = async () => {
  const now = new Date();
  const twelveMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 11, 1);
  const startOfYear = new Date(now.getFullYear(), 0, 1);

  const [allOrders, allOrdersMinimal, categories, products, orderItems] = await Promise.all([
    prisma.order.findMany({
      where: { createdAt: { gte: twelveMonthsAgo } },
      orderBy: { createdAt: "asc" },
      select: {
        total: true,
        status: true,
        deliveryType: true,
        phoneNumber: true,
        createdAt: true,
      },
    }),
    prisma.order.findMany({
      select: {
        total: true,
        status: true,
        deliveryType: true,
        phoneNumber: true,
        createdAt: true,
      },
    }),
    prisma.category.findMany({
      include: {
        _count: {
          select: { products: true },
        },
      },
    }),
    prisma.product.findMany({
      where: { isDeleted: false },
      select: { id: true, subCategory: true },
    }),
    prisma.orderItem.findMany({
      where: {
        order: { status: { notIn: VALID_REVENUE_EXCLUDED } },
      },
      select: {
        productId: true,
        price: true,
        quantity: true,
      },
    }),
  ]);

  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthlyBuckets: Array<{ key: string; month: string; revenue: number; orders: number }> = [];
  const monthlyLookup = new Map<string, { key: string; month: string; revenue: number; orders: number }>();

  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const bucket = { key, month: monthNames[d.getMonth()], revenue: 0, orders: 0 };
    monthlyBuckets.push(bucket);
    monthlyLookup.set(key, bucket);
  }

  for (const order of allOrders) {
    if (VALID_REVENUE_EXCLUDED.includes(order.status)) continue;
    const d = new Date(order.createdAt);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const bucket = monthlyLookup.get(key);
    if (bucket) {
      bucket.revenue += order.total;
      bucket.orders += 1;
    }
  }

  const nonZeroMonths = monthlyBuckets.filter((m) => m.revenue > 0);
  const avgMonthlyRev =
    nonZeroMonths.length > 0
      ? Math.round(nonZeroMonths.reduce((s, m) => s + m.revenue, 0) / nonZeroMonths.length)
      : 0;

  const revenueChartData = monthlyBuckets.map((m) => ({
    month: m.month,
    revenue: m.revenue,
    orders: m.orders,
    target: m.revenue > 0 ? Math.round(m.revenue * 1.1) : avgMonthlyRev,
  }));

  // Summary KPIs across all orders
  const statusCounts: Record<string, number> = {};
  let insideDhakaOrders = 0;
  let insideDhakaRevenue = 0;
  let outsideDhakaOrders = 0;
  let outsideDhakaRevenue = 0;
  let validOrderCount = 0;
  let totalValidRevenue = 0;
  let grossSalesYtd = 0;
  let deliveredCount = 0;

  const customerOrderCounts = new Map<string, number>();

  for (const order of allOrdersMinimal) {
    statusCounts[order.status] = (statusCounts[order.status] || 0) + 1;
    if (order.status === OrderStatus.DELIVERED) {
      deliveredCount += 1;
    }

    if (order.phoneNumber) {
      customerOrderCounts.set(order.phoneNumber, (customerOrderCounts.get(order.phoneNumber) || 0) + 1);
    }

    if (!VALID_REVENUE_EXCLUDED.includes(order.status)) {
      validOrderCount += 1;
      totalValidRevenue += order.total;
      if (new Date(order.createdAt) >= startOfYear) {
        grossSalesYtd += order.total;
      }

      if (order.deliveryType === "inside") {
        insideDhakaOrders += 1;
        insideDhakaRevenue += order.total;
      } else {
        outsideDhakaOrders += 1;
        outsideDhakaRevenue += order.total;
      }
    }
  }

  const totalCustomers = customerOrderCounts.size;
  const returningCustomers = Array.from(customerOrderCounts.values()).filter((c) => c >= 2).length;
  const returningCustomerRate =
    totalCustomers > 0 ? Number(((returningCustomers / totalCustomers) * 100).toFixed(1)) : 0;

  const averageOrderValue =
    validOrderCount > 0 ? Math.round(totalValidRevenue / validOrderCount) : 0;

  const totalAllOrders = allOrdersMinimal.length;
  const deliveryRate =
    totalAllOrders > 0 ? Number(((deliveredCount / totalAllOrders) * 100).toFixed(1)) : 0;

  const categoryDistribution = categories.map((cat) => ({
    name: cat.name,
    productCount: cat._count.products,
  }));

  // Subcategory breakdown & real Revenue By Category share
  const productSubCatMap = new Map<string, string>();
  const subCategoryCounts: Record<string, number> = {};
  for (const p of products) {
    productSubCatMap.set(p.id, p.subCategory);
    subCategoryCounts[p.subCategory] = (subCategoryCounts[p.subCategory] || 0) + 1;
  }
  const subCategoryDistribution = Object.entries(subCategoryCounts).map(([name, count]) => ({
    name,
    count,
  }));

  const categoryRevMap: Record<string, number> = {};
  let totalItemRevenue = 0;
  for (const item of orderItems) {
    const subCat = (item.productId && productSubCatMap.get(item.productId)) || "Other";
    const rev = item.price * item.quantity;
    categoryRevMap[subCat] = (categoryRevMap[subCat] || 0) + rev;
    totalItemRevenue += rev;
  }

  const palette = ["#166534", "#111827", "#b87c2b", "#2563eb", "#7c3aed", "#dc2626"];
  const categoryRevenueShare = Object.entries(categoryRevMap)
    .sort((a, b) => b[1] - a[1])
    .map(([name, revenue], index) => ({
      name,
      revenue,
      value: totalItemRevenue > 0 ? Math.round((revenue / totalItemRevenue) * 100) : 0,
      color: palette[index % palette.length],
    }));

  return {
    summary: {
      averageOrderValue,
      grossSalesYtd,
      totalValidRevenue,
      validOrderCount,
      totalCustomers,
      returningCustomerRate,
      deliveryRate,
    },
    revenueChartData,
    statusCounts,
    deliveryBreakdown: {
      insideDhaka: insideDhakaOrders,
      insideDhakaRevenue,
      outsideDhaka: outsideDhakaOrders,
      outsideDhakaRevenue,
    },
    categoryDistribution,
    subCategoryDistribution,
    categoryRevenueShare,
  };
};

export const AnalyticsService = {
  getDashboardOverview,
  getSalesAnalytics,
};
