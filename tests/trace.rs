#[test]
fn standalone_trace_exercises_dynamic_terrain_and_retargeting() {
    let scene = traffic_challenge::trace::load(std::path::Path::new("detour.json")).unwrap();
    assert_eq!(scene.agents.len(), 2);
    assert_eq!(scene.ticks, 360);
    assert_eq!(scene.name, "custom-trace");
}
