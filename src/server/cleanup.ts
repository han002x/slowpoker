import { sql } from "drizzle-orm"
import type { Database } from "../db/client"

export async function cleanupIdle(db: Database) {
  return db.transaction(async (tx) => {
    // All CTEs share a snapshot. Read settled hands before the room cascades
    // take effect, and credit only rooms actually deleted by this invocation.
    const { rows: [removed] } = await tx.execute<{ rooms: number }>(sql`
      with expired as (
        delete from rooms where last_active_at <= now() - interval '7 days'
        returning id
      ), settled as (
        select r.player_id, count(*) as hands, count(*) filter (where r.won) as wins, sum(r.net) as net
        from expired e join games g on g.room_id = e.id join game_results r on r.game_id = g.id
        group by r.player_id
      ), archived as (
        update profiles p set archived_hands = p.archived_hands + s.hands,
          archived_wins = p.archived_wins + s.wins, archived_net = p.archived_net + s.net
        from settled s where p.id = s.player_id
      )
      select count(*)::int as rooms from expired
    `)

    // Seats and hosts are needed to resume surviving games. Sessions cascade.
    const { rows: [deleted] } = await tx.execute<{ profiles: number }>(sql`
      with expired as (
        delete from profiles p
        where p.last_active_at <= now() - interval '30 days'
          and not exists (select from rooms where host_id = p.id)
          and not exists (select from room_members where player_id = p.id)
        returning id
      ), cleared as (
        delete from rate_limits where player_id in (select id from expired)
      )
      select count(*)::int as profiles from expired
    `)
    return { rooms: removed.rooms, profiles: deleted.profiles }
  })
}
