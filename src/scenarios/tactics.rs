//! Player orders in formation space. A control group can change course while
//! the rest of the army keeps its original route. The solver only sees live posts.
use super::{generated::Layout, *};

pub const NAMES: &[&str] = &["screen", "waypoints", "scatter", "peel", "hull-down"];

pub(super) fn leg(s: &mut Scene, group: u16, interval: Range<u32>, from: Vec2, to: Vec2) {
    s.rules.orders.push(OrderLeg {
        group,
        start: interval.start * HZ,
        end: interval.end * HZ,
        from,
        to,
    });
}

pub(super) fn post(s: &mut Scene, group: u16, interval: Range<u32>, at: Vec2) {
    leg(s, group, interval, at, at);
}

pub(super) fn build_tactics(name: &str, layout: &mut Layout) -> Option<Scene> {
    Some(match name {
        "screen" => screen(layout),
        "waypoints" => waypoints(layout),
        "scatter" => scatter(layout),
        "peel" => peel(layout),
        "hull-down" => hull_down(layout),
        _ => return None,
    })
}

// Track a shared anchor through cross traffic, then widen the screen around
// a roadblock. Both wings have to close ranks again on the far side.
fn screen(layout: &mut Layout) -> Scene {
    let mut s = course("screen", 128, 94, 45);
    let start = vec2(140., 450.);
    let end = vec2(1110., 455.);
    let turn = 200. + layout.pick(8) as f32 * 10.;
    let crossing = 465. + 10. * layout.pick(8) as f32;
    // The half-width of the screen changes with the depth of the obstacle.
    // Leave room for the entire 4-by-3 formation, including its turning hulls.
    let depth = 10 + layout.pick(4);
    for x in 78..91 {
        for y in 54 - depth..55 + depth {
            s.grid.block(x, y);
        }
    }
    let spread = 90. + 10. * depth as f32;
    let path = [
        (0, start, 95.),
        (11, vec2(430., turn), 95.),
        (22, vec2(625., 545.), 95.),
        (27, vec2(730., 545.), spread),
        (34, vec2(970., 545.), spread),
        (41, end, 95.),
    ];
    for (group, kind, spacing, side) in [(0, Kind::Car, 35., -1.), (1, Kind::Tank, 41., 1.)] {
        let wing = |(_, anchor, radius)| anchor + vec2(0., side * radius);
        let goal = wing(path[path.len() - 1]);
        deploy(&mut s, kind, 12, 4, spacing, wing(path[0]), Some(goal));
        for &[a, b] in path.array_windows() {
            leg(&mut s, group, a.0..b.0, wing(a) - goal, wing(b) - goal);
        }
    }
    // A convoy crosses the moving screen at the first change of bearing.
    // Its actual velocity and contacts remain visible, its orders are independent.
    deploy(
        &mut s,
        Kind::Car,
        16,
        2,
        36.,
        vec2(crossing, 760.),
        Some(vec2(crossing, 175.)),
    );
    s.rules.independent = Some(2);
    s
}

// Staged movement down a switchback road. The next checkpoint is issued
// without cancelling momentum at the previous one.
fn waypoints(layout: &mut Layout) -> Scene {
    let mut s = course("waypoints", 123, 94, 62);
    let gap = 22 + layout.pick(9);
    let end = vec2(1090., 460.);
    deploy(&mut s, Kind::Car, 24, 4, 34., vec2(165., 460.), Some(end));
    divider(&mut s.grid, 36..41, |y| y.abs_diff(gap) < 10);
    divider(&mut s.grid, 78..83, |y| y.abs_diff(92 - gap) < 10);
    post(&mut s, 0, 0..17, vec2(504., 10. * gap as f32) - end);
    post(&mut s, 0, 17..39, vec2(910., 10. * (92 - gap) as f32) - end);
    s
}

fn scatter(layout: &mut Layout) -> Scene {
    let mut s = course("scatter", 112, 90, 40);
    let split = 8 + layout.pick(4) as u32;
    for (g, dir) in [vec2(-1., -1.), vec2(1., -1.), vec2(-1., 1.), vec2(1., 1.)]
        .into_iter()
        .enumerate()
    {
        let start = vec2(140., 450.) + 28. * dir;
        let end = vec2(930., 450.) + 28. * dir;
        deploy(&mut s, Kind::Infantry, 16, 4, 10., start, Some(end));
        // Break formation to vacate the impact zone, then resume the march.
        post(&mut s, g as u16, 0..split, vec2(-500., 0.));
        post(
            &mut s,
            g as u16,
            split..split + 7,
            vec2(-500., 0.) + 120. * dir,
        );
    }
    // Re-form through cover rather than walking straight to the rally point.
    let gap = 29 + layout.pick(5);
    divider(&mut s.grid, 65..71, |y| {
        y.abs_diff(gap) < 4 || y.abs_diff(90 - gap) < 4
    });
    s
}

fn peel(layout: &mut Layout) -> Scene {
    let mut s = course("peel", 136, 105, 53);
    let split = 6 + layout.pick(4) as u32;
    for (g, y) in [380., 520., 660.].into_iter().enumerate() {
        let end = vec2(1150., y);
        deploy(&mut s, Kind::Tank, 8, 4, 40., vec2(180., y), Some(end));
        if g != 1 {
            let flank = if g == 0 { 165. } else { 880. };
            post(&mut s, g as u16, split..split + 17, vec2(775., flank) - end);
        }
    }
    divider(&mut s.grid, 61..66, |y| {
        (10..24).contains(&y) || (45..59).contains(&y) || (81..95).contains(&y)
    });
    s
}

// A line of firing bays is wide enough for a tank to enter and withdraw,
// but too narrow to turn around. A second order sends it forward again.
fn hull_down(layout: &mut Layout) -> Scene {
    let mut s = course("hull-down", 94, 69, 30);
    let line = 425. + layout.pick(6) as f32 * 10.;
    let end = vec2(805., 350.);
    deploy(&mut s, Kind::Tank, 12, 1, 50., vec2(125., 350.), Some(end));
    for y in (4..=64).step_by(5) {
        for x in 30..59 {
            s.grid.block(x, y);
            s.grid.block(x, y + 1);
        }
    }
    post(&mut s, 0, 0..11, vec2(line - end.x, 0.));
    post(&mut s, 0, 11..17, vec2(line - 90. - end.x, 0.));
    s
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn screen_splits_to_clear_the_roadblock_then_closes_ranks() {
        for seed in 0..64 {
            let s = build_ordered("screen", seed, 37).unwrap();
            let wing = |group| s.rules.orders.iter().filter(move |l| l.group == group);

            // Continuing together instead of splitting would send both wings
            // through the roadblock, even on reflected or transposed maps.
            let tick = 30 * HZ;
            let at = |g| {
                wing(g)
                    .find(|l| (l.start..l.end).contains(&tick))
                    .unwrap()
                    .offset(tick)
            };
            let shared = (at(0) + at(1)) * 0.5;
            for group in [0, 1] {
                let members = || s.agents.iter().filter(|a| a.group == group);
                let blocked = |a: &Agent, offset, heading| {
                    let pose = Agent {
                        pos: a.goal.unwrap() + offset,
                        heading,
                        ..*a
                    };
                    crate::physics::hits_wall(&s.grid, &pose)
                };
                assert!(members().any(|a| blocked(a, shared, a.heading)));

                let legs: Vec<_> = wing(group).collect();
                assert_eq!(legs[0].start, 0);
                for &[a, b] in legs.array_windows() {
                    assert_eq!((a.end, a.to), (b.start, b.from));
                }
                let last = legs.last().unwrap();
                assert_eq!(last.to, Vec2::ZERO);
                assert!((1..=4 * HZ).contains(&(s.ticks - last.end)));

                // Check inside corners throughout each leg, not just endpoints.
                for leg in legs {
                    let delta = leg.to - leg.from;
                    let speed = delta.length() * HZ as f32 / (leg.end - leg.start) as f32;
                    let heading = delta.to_angle();
                    for a in members() {
                        assert!(speed <= s.grid.speed(a.kind));
                        for t in leg.start..leg.end {
                            assert!(!blocked(a, leg.offset(t), heading), "seed {seed}, tick {t}");
                        }
                    }
                }
            }
        }
    }

    #[test]
    fn intermediate_posts_fit_and_orders_never_compete_for_a_group() {
        for &name in NAMES {
            for seed in 0..64 {
                let scene = build_ordered(name, seed, 37).unwrap();
                for (index, leg) in scene.rules.orders.iter().enumerate() {
                    assert!(leg.start + 2 * HZ <= leg.end && leg.end < scene.ticks);
                    assert!(
                        scene.rules.orders[..index]
                            .iter()
                            .filter(|prev| prev.group == leg.group)
                            .all(|prev| prev.end <= leg.start)
                    );
                    let mut members = 0;
                    for a in scene.agents.iter().filter(|a| a.group == leg.group) {
                        members += 1;
                        for offset in [leg.from, leg.to] {
                            let pose = Agent {
                                pos: a.goal.unwrap() + offset,
                                ..*a
                            };
                            assert!(
                                !crate::physics::hits_wall(&scene.grid, &pose),
                                "{name} seed {seed} at {pose:?}"
                            );
                        }
                    }
                    assert!(members > 0);
                }
            }
        }
    }
}
