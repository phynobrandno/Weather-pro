
export function convertTemperature(celsius, unit = "C") {
  if (celsius === null || celsius === undefined) {
    return "--";
  }

  const value =
    unit === "F"
      ? (Number(celsius) * 9) / 5 + 32
      : Number(celsius);

  return Math.round(value);
}

export function formatTemperature(celsius, unit = "C") {
  const value = convertTemperature(celsius, unit);
  return `${value}°${unit}`;
}
