const std = @import("std");
const route = @import("route.zig");

const Change = struct {
    stop: u8,
    x: ?i32 = null,
    y: ?i32 = null,
    open: ?i32 = null,
    close: ?i32 = null,
};

const Request = struct {
    scenario: u8 = 0,
    capacity: ?i32 = null,
    changes: []const Change = &.{},
};

const Visit = struct {
    id: i32,
    start: i32,
    delay: i32,
    load: i32,
};

const Report = struct {
    total: i32,
    moving: i32,
    waiting: i32,
    missed: i32,
    visits: [10]Visit,

    fn read(data: []const i32) Report {
        var visits: [10]Visit = undefined;
        for (&visits, 0..) |*v, i| {
            const cells = data[4 + 4 * i ..][0..4];
            v.* = .{
                .id = cells[0],
                .start = cells[1],
                .delay = cells[2],
                .load = cells[3],
            };
        }
        return .{
            .total = data[0],
            .moving = data[1],
            .waiting = data[2],
            .missed = data[3],
            .visits = visits,
        };
    }
};

const Plan = struct {
    evaluated: i32,
    optimal: ?Report,
    nearest: Report,
};

fn plan(input: Request) !Plan {
    if (input.scenario > 2) return error.InvalidScenario;
    const default_cap = route.preset(input.scenario);
    const data: *[160]i32 = @ptrFromInt(route.data());
    for (input.changes) |edit| {
        if (edit.stop >= 10) return error.InvalidId;
        const row = data[4 * edit.stop ..][0..4];
        row[0] = edit.x orelse row[0];
        row[1] = edit.y orelse row[1];
        row[2] = edit.open orelse row[2];
        row[3] = edit.close orelse row[3];
        if (row[2] > 599 or row[3] > 600) return error.InvalidWindow;
    }
    for (0..10) |i| {
        for (i + 1..11) |j| {
            if (data[4 * i] == data[4 * j] and data[4 * i + 1] == data[4 * j + 1]) return error.DuplicateLocation;
        }
    }
    const status = route.solve(input.capacity orelse default_cap);
    if (status < 0) return error.InvalidParameters;
    return .{
        .evaluated = data[44],
        .optimal = if (status == 1) Report.read(data[48..92]) else null,
        .nearest = Report.read(data[104..148]),
    };
}

pub fn main() !void {
    var arena = std.heap.ArenaAllocator.init(std.heap.page_allocator);
    defer arena.deinit();
    const allocator = arena.allocator();
    const args = try std.process.argsAlloc(allocator);
    if (args.len != 2) {
        std.debug.print("Usage: zig run src/cli.zig -- request.json\n", .{});
        return error.ExpectedInputFile;
    }
    const text = try std.fs.cwd().readFileAlloc(allocator, args[1], 64 * 1024);
    const input = try std.json.parseFromSliceLeaky(Request, allocator, text, .{});
    const result = try plan(input);
    const out = std.io.getStdOut().writer();
    try std.json.stringify(result, .{ .whitespace = .indent_2 }, out);
    try out.writeByte('\n');
}

test "input overrides and infeasible plans" {
    const base = try plan(.{});
    try std.testing.expectEqual(@as(i32, 152), base.optimal.?.total);
    const edited = try plan(.{ .changes = &.{.{ .stop = 0, .x = 4 }} });
    try std.testing.expectEqual(@as(i32, 150), edited.optimal.?.total);
    const impossible = try plan(.{ .scenario = 2 });
    try std.testing.expect(impossible.optimal == null);
    try std.testing.expectEqual(@as(i32, 2), impossible.nearest.missed);
}

test "input rejects duplicate addresses, unknown IDs and inverted windows" {
    try std.testing.expectError(error.DuplicateLocation, plan(.{ .changes = &.{.{ .stop = 0, .x = 9, .y = 9 }} }));
    try std.testing.expectError(error.InvalidId, plan(.{ .changes = &.{.{ .stop = 10 }} }));
    try std.testing.expectError(error.InvalidParameters, plan(.{ .changes = &.{.{ .stop = 0, .open = 99 }} }));
}
