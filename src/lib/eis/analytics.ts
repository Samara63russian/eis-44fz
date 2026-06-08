import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

export async function getDashboardAnalytics() {
  const [stats, byRegion, byProcedure, recentActivity] = await Promise.all([
    db.execute<{
      total_procurements: string;
      total_organizations: string;
      total_contracts: string;
      total_value: string;
      avg_price: string;
      today_count: string;
      week_count: string;
    }>(sql`
      SELECT
        (SELECT COUNT(*) FROM procurements)::text AS total_procurements,
        (SELECT COUNT(*) FROM organizations)::text AS total_organizations,
        (SELECT COUNT(*) FROM contracts)::text AS total_contracts,
        (SELECT COALESCE(SUM(max_price), 0)::text FROM procurements WHERE max_price > 0) AS total_value,
        (SELECT COALESCE(AVG(max_price), 0)::text FROM procurements WHERE max_price > 0) AS avg_price,
        (SELECT COUNT(*)::text FROM procurements WHERE publish_date >= CURRENT_DATE) AS today_count,
        (SELECT COUNT(*)::text FROM procurements WHERE publish_date >= CURRENT_DATE - INTERVAL '7 days') AS week_count
    `),

    db.execute<{ region_name: string; count: string; total_price: string }>(sql`
      SELECT r.name AS region_name, COUNT(*)::text AS count,
             COALESCE(SUM(p.max_price), 0)::text AS total_price
      FROM procurements p
      JOIN regions r ON r.code = p.region_code
      WHERE p.publish_date >= CURRENT_DATE - INTERVAL '30 days'
      GROUP BY r.name
      ORDER BY COUNT(*) DESC
      LIMIT 8
    `),

    db.execute<{ procedure_type: string; count: string }>(sql`
      SELECT COALESCE(procedure_type, 'other') AS procedure_type, COUNT(*)::text AS count
      FROM procurements
      WHERE publish_date >= CURRENT_DATE - INTERVAL '30 days'
      GROUP BY procedure_type
      ORDER BY COUNT(*) DESC
      LIMIT 6
    `),

    db.execute<{ date: string; count: string }>(sql`
      SELECT DATE(publish_date)::text AS date, COUNT(*)::text AS count
      FROM procurements
      WHERE publish_date >= CURRENT_DATE - INTERVAL '14 days'
      GROUP BY DATE(publish_date)
      ORDER BY date ASC
    `),
  ]);

  return {
    stats: stats[0],
    byRegion,
    byProcedure,
    recentActivity,
  };
}
