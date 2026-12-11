///|
using @game {
  type StarMerge,
  type MergeDirection,
  direction_for_key,
  direction_for_swipe,
  slide_values,
  tile_value,
}

///|
test "tile values and slide line merge once per pair" {
  assert_eq(tile_value(0), 0)
  assert_eq(tile_value(1), 2)
  assert_eq(tile_value(11), 2048)
  let (line, gain, merges) = slide_values([1, 1, 1, 1])
  assert_eq(line, [2, 2, 0, 0])
  assert_eq(gain, 8)
  assert_eq(merges, 2)
  let (spaced, gain2, merges2) = slide_values([2, 0, 2, 0])
  assert_eq(spaced, [3, 0, 0, 0])
  assert_eq(gain2, 8)
  assert_eq(merges2, 1)
}

///|
test "left move compresses, merges, and scores" {
  let game = StarMerge::from_cells(
    [1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    seed=7,
  )
  assert_true(game.shift(Left))
  assert_eq(game.board()[0], 2)
  assert_eq(game.score(), 4)
  assert_eq(game.merges(), 1)
  assert_true(game.last_gain() == 4)
}

///|
test "right and up traversal preserve the same merge rules" {
  let game = StarMerge::from_cells(
    [0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    seed=11,
  )
  assert_true(game.shift(Right))
  assert_eq(game.board()[3], 2)
  let game2 = StarMerge::from_cells(
    [1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    seed=12,
  )
  assert_true(game2.shift(Up))
  assert_eq(game2.board()[0], 2)
}

///|
test "blocked move does not spawn a tile" {
  let game = StarMerge::from_cells(
    [1, 2, 4, 8, 2, 4, 8, 16, 4, 8, 16, 32, 8, 16, 32, 64],
    seed=3,
  )
  let before = game.board().copy()
  assert_false(game.shift(Left))
  assert_eq(game.moves(), 0)
  for index in 0..<16 {
    assert_eq(game.board()[index], before[index])
  }
}

///|
test "full board without matches ends the game and restart resets" {
  let game = StarMerge::from_cells(
    [1, 2, 1, 2, 2, 1, 2, 1, 1, 2, 1, 2, 2, 1, 2, 1],
    seed=5,
  )
  assert_false(game.shift(Left))
  assert_eq(game.phase(), GameOver)
  game.restart()
  assert_eq(game.phase(), Playing)
  assert_eq(game.score(), 0)
  assert_eq(game.moves(), 0)
  let mut occupied = 0
  for index in 0..<16 {
    if game.board()[index] != 0 {
      occupied = occupied + 1
    }
  }
  assert_eq(occupied, 2)
}

///|
test "keyboard and swipe directions are portable" {
  assert_eq(direction_for_key("ArrowLeft"), Some(Left))
  assert_eq(direction_for_key("KeyA"), Some(Left))
  assert_eq(direction_for_key("ArrowRight"), Some(Right))
  assert_eq(direction_for_key("ArrowUp"), Some(Up))
  assert_eq(direction_for_key("KeyS"), Some(Down))
  assert_eq(direction_for_key("Space"), None)
  assert_eq(direction_for_swipe(42.0, 3.0), Some(Right))
  assert_eq(direction_for_swipe(-42.0, 3.0), Some(Left))
  assert_eq(direction_for_swipe(2.0, -42.0), Some(Up))
  assert_eq(direction_for_swipe(2.0, 42.0), Some(Down))
  assert_eq(direction_for_swipe(4.0, 5.0), None)
  let game = StarMerge::from_cells(
    [1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    seed=9,
  )
  assert_true(game.handle_swipe(-24.0, 1.0))
}

///|
test "same seed and move timeline is repeatable" {
  let left = StarMerge::new(seed=0x2048)
  let right = StarMerge::new(seed=0x2048)
  let directions : Array[MergeDirection] = [Left, Down, Right, Up, Left]
  for direction in directions {
    ignore(left.shift(direction))
    ignore(right.shift(direction))
    for index in 0..<16 {
      assert_eq(left.board()[index], right.board()[index])
    }
    assert_eq(left.score(), right.score())
    assert_eq(left.moves(), right.moves())
  }
}

///|
test "headless multi-frame update keeps particles and camera alive" {
  let game = StarMerge::from_cells(
    [1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    seed=13,
  )
  assert_true(game.shift(Left))
  assert_true(game.particles().live_count() > 0)
  for _ in 0..<120 {
    game.update(1.0 / 60.0)
  }
  assert_true(game.time() > 1.9)
  assert_eq(game.flash(), 0.0)
}
