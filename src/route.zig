const std = @import("std");

const max = 10;
const depot: usize = max;
const visit = 4;
const inf = 1_000_000;
const Stop = struct { x: i32, y: i32, open: i32, close: i32 };
const Route = [max]usize;
const Cell = struct { finish: i32 = inf, prev: usize = depot };

// Time is counted in integer minutes from 08:00. Even IDs are pickups;
// the following odd ID is the delivery of the same unit.
const base = [max + 1]Stop{
    .{ .x = 3, .y = 6, .open = 0, .close = 72 },
    .{ .x = 20, .y = 5, .open = 20, .close = 145 },
    .{ .x = 10, .y = 2, .open = 0, .close = 95 },
    .{ .x = 29, .y = 3, .open = 35, .close = 148 },
    .{ .x = 24, .y = 9, .open = 35, .close = 135 },
    .{ .x = 29, .y = 15, .open = 55, .close = 155 },
    .{ .x = 7, .y = 17, .open = 0, .close = 125 },
    .{ .x = 12, .y = 13, .open = 30, .close = 165 },
    .{ .x = 21, .y = 17, .open = 45, .close = 143 },
    .{ .x = 4, .y = 12, .open = 60, .close = 175 },
    .{ .x = 9, .y = 9, .open = 0, .close = inf },
};
var stops = base;
var cells: [1 << max][max]Cell = undefined;
var costs: [max + 1][max + 1]i32 = undefined;
var memory = [_]i32{0} ** 160;
var evaluated: i32 = 0;

fn delta(a: i32, b: i32) i32 {
    return @intCast(@abs(a - b));
}

// A river divides the street grid. Any shortest path between banks needs
// exactly one crossing. Compare the three possible vertical detours.
fn crossing(a: Stop, b: Stop) i32 {
    if ((a.x <= 14) == (b.x <= 14)) return -1;
    var best: i32 = inf;
    var y: i32 = -1;
    for ([_]i32{ 3, 10, 17 }) |bridge| {
        const dy = delta(a.y, bridge) + delta(b.y, bridge);
        if (dy < best) {
            best = dy;
            y = bridge;
        }
    }
    return y;
}

fn travel(a: Stop, b: Stop) i32 {
    const bridge = crossing(a, b);
    const dy = if (bridge < 0) delta(a.y, b.y) else delta(a.y, bridge) + delta(b.y, bridge);
    return delta(a.x, b.x) + dy;
}

fn precompute() void {
    for (stops, 0..) |a, i| {
        for (stops, 0..) |b, j| costs[i][j] = travel(a, b);
    }
}

fn bit(id: usize) usize {
    return @as(usize, 1) << @intCast(id);
}

fn allowed(mask: usize, id: usize, load: i32, cap: i32) bool {
    if (mask & bit(id) != 0) return false;
    return if (id % 2 == 0) load < cap else mask & bit(id - 1) != 0;
}

fn change(id: usize) i32 {
    return if (id % 2 == 0) 1 else -1;
}

fn arrival(from: usize, to: usize, now: i32) i32 {
    return @max(stops[to].open, now + costs[from][to]);
}

// Waiting is allowed. For each (mask, last), an earlier finish dominates
// all later finishes: load and admissible next visits depend only on mask.
fn optimal(n: usize, cap: i32, order: *Route) i32 {
    const full = bit(n) - 1;
    for (cells[0 .. full + 1]) |*row| @memset(row, .{});
    evaluated = 0;
    for (0..n) |id| {
        if (id % 2 == 1) continue;
        const at = arrival(depot, id, 0);
        if (at <= stops[id].close) cells[bit(id)][id].finish = at + visit;
    }
    for (1..full + 1) |mask| {
        const taken: i32 = @popCount(mask & 0x155);
        const given: i32 = @popCount(mask & 0x2aa);
        for (0..n) |last| {
            const now = cells[mask][last].finish;
            if (now == inf) continue;
            evaluated += 1;
            for (0..n) |id| {
                if (!allowed(mask, id, taken - given, cap)) continue;
                const at = arrival(last, id, now);
                const cell = &cells[mask | bit(id)][id];
                if (at <= stops[id].close and at + visit < cell.finish) {
                    cell.* = .{ .finish = at + visit, .prev = last };
                }
            }
        }
    }
    var best: i32 = inf;
    var last = depot;
    for (0..n) |id| {
        const end = cells[full][id].finish + costs[id][depot];
        if (end < best) {
            best = end;
            last = id;
        }
    }
    if (best == inf) return inf;
    var mask = full;
    for (0..n) |i| {
        order[n - i - 1] = last;
        const prev = cells[mask][last].prev;
        mask ^= bit(last);
        last = prev;
    }
    return best;
}

// The comparison route always respects precedence and capacity. A missed
// window is reported, never discarded or labelled feasible.
fn nearest(n: usize, cap: i32, order: *Route) void {
    var from = depot;
    var mask: usize = 0;
    var load: i32 = 0;
    for (0..n) |i| {
        var best: i32 = inf;
        var next = depot;
        for (0..n) |id| {
            if (allowed(mask, id, load, cap) and costs[from][id] < best) {
                best = costs[from][id];
                next = id;
            }
        }
        order[i] = next;
        mask |= bit(next);
        load += change(next);
        from = next;
    }
}

// Linear memory ABI: 11 stops × 4 integers, then two route reports.
// Each report holds totals followed by 10 rows [id, arrival, late, cargo].
fn report(order: Route, pos: usize) void {
    var now: i32 = 0;
    var from = depot;
    var moving: i32 = 0;
    var load: i32 = 0;
    var misses: i32 = 0;
    for (order, 0..) |id, i| {
        const at = arrival(from, id, now);
        moving += costs[from][id];
        const late = @max(0, at - stops[id].close);
        if (late > 0) misses += 1;
        load += change(id);
        const row = pos + 4 + i * 4;
        memory[row..][0..4].* = .{ @intCast(id), at, late, load };
        now = at + visit;
        from = id;
    }
    now += costs[from][depot];
    moving += costs[from][depot];
    memory[pos..][0..4].* = .{ now, moving, now - moving - max * visit, misses };
}

pub export fn data() usize {
    return @intFromPtr(&memory);
}

export fn bridgeY(a: usize, b: usize) i32 {
    if (a > depot or b > depot) return -1;
    return crossing(stops[a], stops[b]);
}

pub export fn preset(scenario: i32) i32 {
    var sample = base;
    if (scenario == 1) {
        sample[6].close = 28;
        sample[7].close = 55;
        sample[0].close = 67;
        sample[2].close = 85;
    } else if (scenario == 2) {
        sample[2].open = 20;
        sample[3].close = 38;
    }
    for (sample, 0..) |s, i| memory[i * 4 ..][0..4].* = .{ s.x, s.y, s.open, s.close };
    return if (scenario == 1) 2 else 3;
}

pub export fn solve(cap: i32) i32 {
    if (cap < 1 or cap > 5) return -1;
    for (&stops, 0..) |*s, i| {
        const v = memory[i * 4 ..][0..4];
        if (v[0] < 0 or v[0] > 32 or (v[0] > 14 and v[0] < 18) or
            v[1] < 0 or v[1] > 20 or v[2] < 0 or v[2] > v[3] or v[3] > inf) return -1;
        s.* = .{ .x = v[0], .y = v[1], .open = v[2], .close = v[3] };
    }
    precompute();
    var order: Route = undefined;
    nearest(max, cap, &order);
    report(order, 104);
    @memset(memory[48..92], 0);
    const best = optimal(max, cap, &order);
    memory[44] = evaluated;
    if (best == inf) return 0;
    report(order, 48);
    return 1;
}

fn brute(n: usize, cap: i32, load: i32, mask: usize, last: usize, now: i32) i32 {
    if (mask == bit(n) - 1) return now + costs[last][depot];
    var best: i32 = inf;
    for (0..n) |id| {
        if (!allowed(mask, id, load, cap)) continue;
        const at = arrival(last, id, now);
        if (at <= stops[id].close) {
            best = @min(best, brute(n, cap, load + change(id), mask | bit(id), id, at + visit));
        }
    }
    return best;
}

test "subset DP matches exhaustive enumeration across 36 instances" {
    for (0..12) |seed| {
        stops = base;
        stops[1].close = @intCast(25 + seed * 7);
        stops[2].open = @intCast(seed * 3);
        stops[4].y = @intCast((seed * 5) % 21);
        stops[5].x = @intCast(18 + seed);
        precompute();
        for (1..4) |c| {
            const cap: i32 = @intCast(c);
            var order: Route = undefined;
            try std.testing.expectEqual(brute(6, cap, 0, 0, depot, 0), optimal(6, cap, &order));
        }
    }
}

test "bridge detours and same-bank paths" {
    const a: Stop = .{ .x = 14, .y = 5, .open = 0, .close = 90 };
    var b = a;
    b.x = 18;
    try std.testing.expectEqual(@as(i32, 8), travel(a, b));
    try std.testing.expectEqual(travel(a, b), travel(b, a));
    b.x = 10;
    try std.testing.expectEqual(@as(i32, 4), travel(a, b));
}

test "validation rejects invalid capacity and river locations" {
    _ = preset(0);
    try std.testing.expectEqual(@as(i32, -1), solve(0));
    memory[0] = 16;
    try std.testing.expectEqual(@as(i32, -1), solve(2));
}

test "valid route has no duplicate visits and obeys capacity and precedence" {
    try std.testing.expectEqual(@as(i32, 1), solve(preset(0)));
    var mask: usize = 0;
    var load: i32 = 0;
    for (0..max) |i| {
        const row = memory[52 + i * 4 ..][0..4];
        const id: usize = @intCast(row[0]);
        try std.testing.expect(allowed(mask, id, load, 3));
        load += change(id);
        try std.testing.expectEqual(load, row[3]);
        try std.testing.expect(row[1] >= stops[id].open and row[1] <= stops[id].close);
        mask |= bit(id);
    }
    try std.testing.expectEqual(bit(max) - 1, mask);
    try std.testing.expectEqual(memory[48], memory[49] + memory[50] + max * visit);
}

test "exact solver detects infeasible deadlines" {
    _ = preset(0);
    memory[3] = 1;
    try std.testing.expectEqual(@as(i32, 0), solve(3));
    try std.testing.expect(memory[107] > 0);
}

test "presets illustrate saving time, avoiding delays and impossibility" {
    try std.testing.expectEqual(@as(i32, 1), solve(preset(0)));
    try std.testing.expectEqual(@as(i32, 152), memory[48]);
    try std.testing.expectEqual(@as(i32, 180), memory[104]);
    try std.testing.expectEqual(@as(i32, 0), memory[107]);
    try std.testing.expectEqual(@as(i32, 1), solve(preset(1)));
    try std.testing.expect(memory[107] > 0);
    try std.testing.expectEqual(@as(i32, 0), memory[51]);
    try std.testing.expectEqual(@as(i32, 0), solve(preset(2)));
    try std.testing.expectEqual(@as(i32, 0), memory[48]);
}

test "opening time allows waiting, closing time is inclusive" {
    stops = base;
    stops[0].open = 25;
    stops[0].close = 25;
    precompute();
    var order: Route = undefined;
    const total = optimal(2, 1, &order);
    try std.testing.expectEqual(25 + 2 * visit + costs[0][1] + costs[1][depot], total);
    stops[1].close = 25 + visit + costs[0][1] - 1;
    try std.testing.expectEqual(@as(i32, inf), optimal(2, 1, &order));
}
