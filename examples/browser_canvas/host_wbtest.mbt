///|
test "logical size clamping helpers bound finite values and replace non-finite values" {
  assert_eq(clamp_logical_width(1280.0), 1280.0)
  assert_eq(clamp_logical_width(100.0), 320.0)
  assert_eq(clamp_logical_width(-10.0), 320.0)
  assert_eq(clamp_logical_width(1920.0), 1920.0)
  assert_eq(clamp_logical_width(4000.0), 1920.0)
  assert_eq(clamp_logical_height(720.0), 720.0)
  assert_eq(clamp_logical_height(100.0), 240.0)
  assert_eq(clamp_logical_height(-10.0), 240.0)
  assert_eq(clamp_logical_height(1920.0), 1920.0)
  assert_eq(clamp_logical_height(4000.0), 1920.0)

  let infinity = 1.0e309
  let nan = infinity - infinity
  assert_eq(clamp_logical_width(nan), 960.0)
  assert_eq(clamp_logical_width(infinity), 960.0)
  assert_eq(clamp_logical_width(-infinity), 960.0)
  assert_eq(clamp_logical_height(nan), 540.0)
  assert_eq(clamp_logical_height(infinity), 540.0)
  assert_eq(clamp_logical_height(-infinity), 540.0)
}

///|
test "local date sanitizer accepts valid Gregorian dates" {
  assert_eq(sanitize_local_date_key(19700101), 19700101)
  assert_eq(sanitize_local_date_key(19700131), 19700131)
  assert_eq(sanitize_local_date_key(20000229), 20000229)
  assert_eq(sanitize_local_date_key(20240229), 20240229)
  assert_eq(sanitize_local_date_key(20240131), 20240131)
  assert_eq(sanitize_local_date_key(20240430), 20240430)
  assert_eq(sanitize_local_date_key(20241231), 20241231)
  assert_eq(sanitize_local_date_key(99990101), 99990101)
  assert_eq(sanitize_local_date_key(99991231), 99991231)
}

///|
test "local date sanitizer rejects invalid leap days, month boundaries, and day bounds" {
  assert_eq(sanitize_local_date_key(20230228), 20230228)
  assert_eq(sanitize_local_date_key(20230229), LOCAL_DATE_FALLBACK)
  assert_eq(sanitize_local_date_key(21000229), LOCAL_DATE_FALLBACK)
  assert_eq(sanitize_local_date_key(20240001), LOCAL_DATE_FALLBACK)
  assert_eq(sanitize_local_date_key(20241301), LOCAL_DATE_FALLBACK)
  assert_eq(sanitize_local_date_key(20240100), LOCAL_DATE_FALLBACK)
  assert_eq(sanitize_local_date_key(20240132), LOCAL_DATE_FALLBACK)
  assert_eq(sanitize_local_date_key(20240431), LOCAL_DATE_FALLBACK)
  assert_eq(sanitize_local_date_key(20240631), LOCAL_DATE_FALLBACK)
  assert_eq(sanitize_local_date_key(20240931), LOCAL_DATE_FALLBACK)
  assert_eq(sanitize_local_date_key(20241131), LOCAL_DATE_FALLBACK)
}

///|
test "local date sanitizer rejects year bounds, zero, negative, and malformed keys" {
  assert_eq(sanitize_local_date_key(19691231), LOCAL_DATE_FALLBACK)
  assert_eq(sanitize_local_date_key(19700001), LOCAL_DATE_FALLBACK)
  assert_eq(sanitize_local_date_key(99991232), LOCAL_DATE_FALLBACK)
  assert_eq(sanitize_local_date_key(100000101), LOCAL_DATE_FALLBACK)
  assert_eq(sanitize_local_date_key(0), LOCAL_DATE_FALLBACK)
  assert_eq(sanitize_local_date_key(-1), LOCAL_DATE_FALLBACK)
  assert_eq(sanitize_local_date_key(-20240229), LOCAL_DATE_FALLBACK)
  assert_eq(sanitize_local_date_key(2024022), LOCAL_DATE_FALLBACK)
  assert_eq(sanitize_local_date_key(197001), LOCAL_DATE_FALLBACK)
  assert_eq(sanitize_local_date_key(202402291), LOCAL_DATE_FALLBACK)
  assert_eq(sanitize_local_date_key(20244101), LOCAL_DATE_FALLBACK)
  assert_eq(sanitize_local_date_key(99991301), LOCAL_DATE_FALLBACK)
}

///|
test "local date helpers apply Gregorian leap-year and month-length rules" {
  assert_true(is_leap_year(2000))
  assert_true(is_leap_year(2024))
  assert_false(is_leap_year(1900))
  assert_false(is_leap_year(2023))
  assert_false(is_leap_year(2100))
  assert_eq(days_in_month(2024, 2), 29)
  assert_eq(days_in_month(2023, 2), 28)
  assert_eq(days_in_month(2024, 4), 30)
  assert_eq(days_in_month(2024, 12), 31)
  assert_eq(days_in_month(2024, 0), 0)
  assert_eq(days_in_month(2024, 13), 0)
}
