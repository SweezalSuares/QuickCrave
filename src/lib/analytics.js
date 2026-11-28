export const MEAL_BUCKETS = ['Breakfast', 'Lunch', 'Dinner', 'Beverages'];

function parseSlotHour(slotLabel, createdAt) {
  const match = String(slotLabel || '').match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (match) {
    let hour = Number(match[1]);
    const ampm = match[3].toUpperCase();
    if (ampm === 'PM' && hour !== 12) hour += 12;
    if (ampm === 'AM' && hour === 12) hour = 0;
    return hour + Number(match[2]) / 60;
  }
  const d = new Date(createdAt);
  return d.getHours() + d.getMinutes() / 60;
}

export function classifyMealBucket(itemName, itemCategory, slotLabel, createdAt) {
  const cat = (itemCategory || '').toLowerCase();
  const nm = String(itemName || '').toLowerCase();

  if (
    cat.includes('beverage') ||
    cat.includes('drink') ||
    nm.includes('chai') ||
    nm.includes('coffee') ||
    nm.includes('tea') ||
    nm.includes('juice') ||
    nm.includes('shake') ||
    nm.includes('latte') ||
    nm.includes('lassi')
  ) {
    return 'Beverages';
  }

  if (cat.includes('dinner')) return 'Dinner';
  if (cat.includes('lunch')) return 'Lunch';
  if (cat.includes('breakfast')) return 'Breakfast';

  const hour = parseSlotHour(slotLabel, createdAt);
  if (hour < 11.5) return 'Breakfast';
  if (hour >= 16.5) return 'Dinner';
  return 'Lunch';
}

export function computeOrderAnalytics(orders, menuItems = []) {
  const validOrders = orders.filter(o => o.status !== 'cancelled');
  const activeOrdersCount = orders.filter(
    o => o.status === 'scheduled' || o.status === 'queued' || o.status === 'preparing' || o.status === 'ready'
  ).length;
  const completedOrdersCount = orders.filter(o => o.status === 'collected').length;
  const cancelledOrdersCount = orders.filter(o => o.status === 'cancelled' || o.status === 'no_show').length;

  const totalRevenueOrSpend = validOrders.reduce((s, o) => s + o.total, 0);
  const avgOrderValue = validOrders.length > 0 ? Math.round(totalRevenueOrSpend / validOrders.length) : 0;

  const menuCatMap = new Map();
  for (const m of menuItems) {
    menuCatMap.set(m.id, m.category);
  }

  const dishMap = new Map();
  const mealOrderSets = new Map();
  const mealDishMap = new Map();
  const mealTotals = new Map();
  const shopMap = new Map();

  for (const b of MEAL_BUCKETS) {
    mealOrderSets.set(b, new Set());
    mealDishMap.set(b, new Map());
    mealTotals.set(b, { units: 0, amount: 0, highestOrder: null });
  }

  let maxOrderTotal = -1;
  let maxOrderId = '';
  for (const o of validOrders) {
    if (o.total > maxOrderTotal) {
      maxOrderTotal = o.total;
      maxOrderId = o.id;
    }
  }

  const orderTrend = [];

  // Process chronologically for trend chart
  const chronological = [...validOrders].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  for (const ord of chronological) {
    const seenDishesInOrder = new Set();
    const orderBucketCounts = new Map();

    let shopEntry = shopMap.get(ord.vendorId);
    if (!shopEntry) {
      shopEntry = {
        vendorName: ord.vendorName,
        orders: 0,
        units: 0,
        amount: 0,
        dishQty: new Map(),
      };
      shopMap.set(ord.vendorId, shopEntry);
    }
    shopEntry.orders += 1;
    shopEntry.amount += ord.total;

    for (const it of ord.items) {
      const cat = menuCatMap.get(it.itemId) || 'Meals';
      const bucket = classifyMealBucket(it.name, cat, ord.slotLabel, ord.createdAt);
      const lineTotal = it.unitPrice * it.qty;

      shopEntry.units += it.qty;
      shopEntry.dishQty.set(it.name, (shopEntry.dishQty.get(it.name) || 0) + it.qty);

      // Global dish map
      const key = it.name.toLowerCase();
      const existingDish = dishMap.get(key);
      if (existingDish) {
        existingDish.totalQty += it.qty;
        existingDish.totalAmount += lineTotal;
        if (!seenDishesInOrder.has(key)) {
          existingDish.ordersCount += 1;
          seenDishesInOrder.add(key);
        }
      } else {
        seenDishesInOrder.add(key);
        dishMap.set(key, {
          itemId: it.itemId,
          name: it.name,
          category: cat,
          mealBucket: bucket,
          totalQty: it.qty,
          totalAmount: lineTotal,
          ordersCount: 1,
        });
      }

      // Meal bucket aggregation
      mealOrderSets.get(bucket).add(ord.id);
      const mt = mealTotals.get(bucket);
      mt.units += it.qty;
      mt.amount += lineTotal;
      if (!mt.highestOrder || ord.total > mt.highestOrder.total) {
        mt.highestOrder = {
          tokenCode: ord.tokenCode,
          total: ord.total,
          itemsSummary: ord.items.map(x => `${x.qty}× ${x.name}`).join(', '),
          vendorName: ord.vendorName,
          studentName: ord.studentName,
        };
      }

      const md = mealDishMap.get(bucket);
      const prevMd = md.get(key);
      if (prevMd) {
        prevMd.totalQty += it.qty;
        prevMd.totalAmount += lineTotal;
      } else {
        md.set(key, { name: it.name, totalQty: it.qty, totalAmount: lineTotal });
      }

      orderBucketCounts.set(bucket, (orderBucketCounts.get(bucket) || 0) + it.qty);
    }

    // Dominant meal bucket for this order
    let primaryBucket = 'Lunch';
    let bestBucketQty = -1;
    for (const [b, q] of orderBucketCounts.entries()) {
      if (q > bestBucketQty) {
        bestBucketQty = q;
        primaryBucket = b;
      }
    }

    orderTrend.push({
      orderId: ord.id,
      tokenCode: ord.tokenCode,
      vendorName: ord.vendorName,
      studentName: ord.studentName,
      total: ord.total,
      status: ord.status,
      mealBucket: primaryBucket,
      itemsSummary: ord.items.map(i => `${i.qty}× ${i.name}`).join(', '),
      createdAt: ord.createdAt,
      isHighest: ord.id === maxOrderId,
    });
  }

  const dishBreakdown = Array.from(dishMap.values()).sort(
    (a, b) => b.totalQty - a.totalQty || b.totalAmount - a.totalAmount
  );

  const favoriteOrTopDish = dishBreakdown[0] || null;
  const highestOrder = orderTrend.find(o => o.isHighest) || null;

  const mealBreakdown = MEAL_BUCKETS.map(bucket => {
    const mt = mealTotals.get(bucket);
    const dishesInBucket = Array.from(mealDishMap.get(bucket).values()).sort(
      (a, b) => b.totalQty - a.totalQty || b.totalAmount - a.totalAmount
    );
    return {
      bucket,
      ordersCount: mealOrderSets.get(bucket).size,
      totalUnits: mt.units,
      totalAmount: mt.amount,
      highestItem: dishesInBucket[0] || null,
      highestOrder: mt.highestOrder,
    };
  });

  const shopBreakdown = Array.from(shopMap.entries())
    .map(([vendorId, val]) => {
      let topDishName = null;
      let topQty = 0;
      for (const [dn, qty] of val.dishQty.entries()) {
        if (qty > topQty) {
          topQty = qty;
          topDishName = dn;
        }
      }
      return {
        vendorId,
        vendorName: val.vendorName,
        ordersCount: val.orders,
        totalUnits: val.units,
        totalAmount: val.amount,
        topDishName,
      };
    })
    .sort((a, b) => b.totalAmount - a.totalAmount);

  return {
    totalOrders: validOrders.length,
    activeOrdersCount,
    completedOrdersCount,
    cancelledOrdersCount,
    totalRevenueOrSpend,
    avgOrderValue,
    favoriteOrTopDish,
    highestOrder,
    dishBreakdown,
    orderTrend,
    mealBreakdown,
    shopBreakdown,
  };
}
