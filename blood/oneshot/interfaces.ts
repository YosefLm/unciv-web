// Original: core/src/com/unciv/logic/event/Event.kt
// Original: core/src/com/unciv/logic/map/tile/TileInterface.kt
// The VM checker accepts one candidate and one assertion body. Probe types
// stay private so they do not add public game types to either contract.
export const interfaces = [
 {
  source:'core/src/com/unciv/logic/event/Event.kt',
  abi:'Public empty marker trait Event. Generic event consumers must accept distinct concrete implementors without imposing fields or Clone bounds.',
  code:`// Original: core/src/com/unciv/logic/event/Event.kt
namespace candidate

pub trait Event {}

// Private VM fixtures for generic event consumers.
priv struct ProbeStarted { id: i32 }
priv struct ProbeStopped { reason: str }
impl Event for ProbeStarted {}
impl Event for ProbeStopped {}
priv fn accept_event<E: Event>(move e: E) -> E { move e }
`,
  test:`let a = ProbeStarted { id: 91 }
let b = ProbeStopped { reason: "finished" }
assert accept_event(a.clone()).id == 91
assert accept_event(b.clone()).reason == "finished"
assert accept_event(a.clone()).id == 91`
 },
 {
  source:'core/src/com/unciv/logic/map/tile/TileInterface.kt',
  abi:'TileInterface uses Self for the recursive bound. get_neighbors() returns a fresh lazy Neighbors<Self> value cursor. Implement neighbor_at(index: u64) -> Option<Self> to supply its elements in order without mutating the origin.',
  code:`// Original: core/src/com/unciv/logic/map/tile/TileInterface.kt
namespace candidate

// Each cursor requests only one neighbor at a time. The origin is never mutated.
pub trait TileInterface {
    fn get_neighbors(tile: Self) -> Neighbors<Self> from {};
    fn neighbor_at(tile: Self, index: u64) -> Option<Self> from {};
}
pub struct Neighbors<T> { origin: T, index: u64 }
pub fn Neighbors.new<T: TileInterface + std.Clone>(tile: T) -> Neighbors<T> {
    Neighbors<T> { origin: tile.clone(), index: 0 }
}
impl<T: TileInterface> std.Iter<T> for Neighbors<T> {
    fn next(mut s: Self) -> Option<T> {
        let neighbor = s.origin.neighbor_at(s.index)
        if neighbor is .Some { s.index = s.index + 1 }
        neighbor
    }
}

// Private VM fixtures for generic traversal.
@derive(Copy)
priv struct ProbeTile { id: i32, degree: u64 }
impl TileInterface for ProbeTile {
    fn get_neighbors(tile: Self) -> Neighbors<Self> { Neighbors.new(tile) }
    fn neighbor_at(tile: Self, index: u64) -> Option<Self> {
        if index >= tile.degree { return .None }
        .Some(ProbeTile { id: tile.id + index.to_i32() + 1, degree: 0 })
    }
}
priv struct ProbeView { label: str }
impl TileInterface for ProbeView {
    fn get_neighbors(tile: Self) -> Neighbors<Self> { Neighbors.new(tile) }
    fn neighbor_at(tile: Self, index: u64) -> Option<Self> {
        if index > 0 { return .None }
        .Some(ProbeView { label: tile.label.clone() })
    }
}
priv fn neighbors_of<T: TileInterface>(tile: T) -> Neighbors<T> {
    tile.get_neighbors()
}
`,
  test:`let tile = ProbeTile { id: 12, degree: 2 }
let cursor = neighbors_of(tile)
let .Some(first) = cursor.next() else { assert false; return }
assert first.id == 13
let .Some(second) = cursor.next() else { assert false; return }
assert second.id == 14
assert cursor.next() is .None
assert tile.id == 12
let empty = neighbors_of(first)
assert empty.next() is .None
assert cursor.next() is .None
let next_cursor = neighbors_of(tile)
let .Some(repeated) = next_cursor.next() else { assert false; return }
assert repeated.id == 13
let view = ProbeView { label: "visible" }
let adjacent = neighbors_of(view)
let .Some(v) = adjacent.next() else { assert false; return }
assert v.label == "visible"
assert adjacent.next() is .None
assert view.label == "visible"
let sum: i32 = 0
for next in tile.get_neighbors() { sum = sum + next.id }
assert sum == 27`
 }
]
