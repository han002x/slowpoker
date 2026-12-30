import { sql } from "drizzle-orm"
import type { Database } from "../db/client"

export async function cleanupIdle(db: Database) {
  return db.transaction(async (tx) => {
    // All CTEs share a snapshot. Read settled hands before the room cascades
    // take effect, and credit only rooms actually deleted by this invocation.
    const { rows: [removed] } = await tx.execute<{ rooms: number }>(sql`
      with expired as (
        delete from rooms where last_active_at <= now() - interval '7 days'
        returning id, blind_mode
      ), settled as (
        select r.player_id, count(*) as hands, count(*) filter (where r.won) as wins, sum(r.net) as net
        from expired e join games g on g.room_id = e.id join game_results r on r.game_id = g.id
        group by r.player_id
      ), tournament_settled as (
        select gp.player_id,
          count(*)::int as games,
          count(*) filter (where gp.rank = 1)::int as wins,
          count(*) filter (where gp.itm)::int as itm,
          sum(gp.rank + (gp.tied_count - 1) / 2.0) as rank_sum,
          sum(gp.rating_delta) as delta
        from expired e
        join games g on g.room_id = e.id and g.status = 'completed'
        join game_placements gp on gp.game_id = g.id
        where e.blind_mode in ('hands', 'minutes')
        group by gp.player_id
      ), combined as (
        select
          coalesce(s.player_id, t.player_id) as player_id,
          coalesce(s.hands, 0) as hands,
          coalesce(s.wins, 0) as wins,
          coalesce(s.net, 0) as net,
          coalesce(t.games, 0) as tournament_games,
          coalesce(t.wins, 0) as tournament_wins,
          coalesce(t.itm, 0) as tournament_itm,
          coalesce(t.rank_sum, 0) as tournament_rank_sum,
          coalesce(t.delta, 0) as tournament_delta
        from settled s
        full outer join tournament_settled t on t.player_id = s.player_id
      ), archived as (
        update profiles p set
          archived_hands = p.archived_hands + c.hands,
          archived_wins = p.archived_wins + c.wins,
          archived_net = p.archived_net + c.net,
          archived_tournament_games = p.archived_tournament_games + c.tournament_games,
          archived_tournament_wins = p.archived_tournament_wins + c.tournament_wins,
          archived_tournament_itm = p.archived_tournament_itm + c.tournament_itm,
          archived_tournament_rank_sum = p.archived_tournament_rank_sum + c.tournament_rank_sum,
          archived_tournament_delta = p.archived_tournament_delta + c.tournament_delta
        from combined c where p.id = c.player_id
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
