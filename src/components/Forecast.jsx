
import { useMemo, useState } from "react";

import {
  CalendarDays,
  Droplets,
  Thermometer,
  Wind,
  CloudRain,
  Cloud,
  Sun,
  Activity,
  X,
  ChevronDown,
} from "lucide-react";

import { getWeatherInfo } from "./CurrentWeather";
import { formatTemperature } from "./temperature";
import "./Forecast.css";
const GRAPH_OPTIONS = [
  { key: "temperature_2m", label: "Temperature", unit: "°", icon: Thermometer },
  { key: "apparent_temperature", label: "Feels like", unit: "°", icon: Thermometer },
  { key: "precipitation_probability", label: "Rain chance", unit: "%", icon: Droplets },
  { key: "precipitation", label: "Rainfall", unit: "mm", icon: CloudRain },
  { key: "relative_humidity_2m", label: "Humidity", unit: "%", icon: Droplets },
  { key: "wind_speed_10m", label: "Wind speed", unit: "km/h", icon: Wind },
  { key: "cloud_cover", label: "Cloud cover", unit: "%", icon: Cloud },
  { key: "uv_index", label: "UV index", unit: "", icon: Sun },
];

function Forecast({ weather, location, unit = "C" }) {
  const [selectedDate, setSelectedDate] = useState(null);
  const [activeGraph, setActiveGraph] = useState("temperature_2m");

  if (!weather?.daily) return null;

  const daily = weather.daily;
  const hourly = weather.hourly;

  const getDay = (date, index) => {
    if (index === 0) return "Today";
    if (index === 1) return "Tomorrow";

    return new Date(`${date}T12:00:00`).toLocaleDateString(
      "en-US",
      { weekday: "short" }
    );
  };

  const selectedDayData = useMemo(() => {
    if (!selectedDate || !hourly?.time) return [];

    return hourly.time
      .map((time, index) => ({
        time,
        index,
        date: time.slice(0, 10),
      }))
      .filter((item) => item.date === selectedDate);
  }, [selectedDate, hourly]);

  const graphOption = GRAPH_OPTIONS.find(
    (option) => option.key === activeGraph
  );

  const graphValues = selectedDayData.map(({ index }) => {
    const rawValue = hourly?.[activeGraph]?.[index];

    if (rawValue == null || !Number.isFinite(Number(rawValue))) {
      return null;
    }

    return activeGraph === "temperature_2m" ||
      activeGraph === "apparent_temperature"
      ? unit === "F"
        ? (Number(rawValue) * 9) / 5 + 32
        : Number(rawValue)
      : Number(rawValue);
  });

  const validValues = graphValues.filter((value) => value !== null);
  const graphMin = validValues.length ? Math.min(...validValues) : 0;
  const graphMax = validValues.length ? Math.max(...validValues) : 1;
  const graphRange = graphMax - graphMin || 1;

  const graphWidth = 720;
  const graphHeight = 260;
  const left = 42;
  const right = 18;
  const top = 20;
  const bottom = 40;
  const plotWidth = graphWidth - left - right;
  const plotHeight = graphHeight - top - bottom;

  const pointX = (index) =>
    left +
    (graphValues.length <= 1
      ? plotWidth / 2
      : (index / (graphValues.length - 1)) * plotWidth);

  const pointY = (value) =>
    top + ((graphMax - value) / graphRange) * plotHeight;

  const points = graphValues
    .map((value, index) =>
      value === null ? null : `${pointX(index)},${pointY(value)}`
    )
    .filter(Boolean);

  const selectedDayIndex = daily.time.indexOf(selectedDate);

  const selectedWeather = selectedDayIndex >= 0
    ? getWeatherInfo(daily.weather_code[selectedDayIndex])
    : null;

  const SelectedIcon = selectedWeather?.Icon;

  const graphHasData = validValues.length > 0;

  return (
    <section className="forecast-section">

      <div className="forecast-heading">
        <div>
          <span className="forecast-eyebrow">
            7-DAY WEATHER INFORMATION
          </span>

          <h2>7-Day Forecast</h2>

          <p>
            Weather outlook for {location?.name || "your location"}.
            Select a day to explore its hourly conditions.
          </p>
        </div>

        <div className="forecast-label">
          <CalendarDays size={17} />
          7 Days
        </div>
      </div>

      {/* SEVEN DAY LIST */}

      <div className="forecast-list">

        {daily.time.slice(0, 7).map((date, index) => {
          const weatherInfo = getWeatherInfo(
            daily.weather_code[index]
          );

          const Icon = weatherInfo.Icon;

          const max = Number(daily.temperature_2m_max[index]);
          const min = Number(daily.temperature_2m_min[index]);

          const allMax = Math.max(
            ...daily.temperature_2m_max.slice(0, 7).map(Number)
          );

          const allMin = Math.min(
            ...daily.temperature_2m_min.slice(0, 7).map(Number)
          );

          const range = allMax - allMin || 1;

          const leftPosition = ((min - allMin) / range) * 100;
          const barWidth = Math.max(((max - min) / range) * 100, 8);

          const isSelected = selectedDate === date;

          return (
            <button
              type="button"
              key={date}
              className={`forecast-row ${index === 0 ? "forecast-today" : ""} ${isSelected ? "forecast-selected" : ""}`}
              onClick={() => {
                setSelectedDate((current) =>
                  current === date ? null : date
                );
                setActiveGraph("temperature_2m");
              }}
              aria-expanded={isSelected}
            >

              <span className="forecast-row-day">
                {getDay(date, index)}
              </span>

              <span className="forecast-row-icon">
                <Icon size={27} strokeWidth={1.6} />
              </span>

              <span className="forecast-row-condition">
                {weatherInfo.label}
              </span>

              <span className="forecast-row-min">
                {formatTemperature(min, unit)}
              </span>

              <span className="forecast-temperature-track">
                <span
                  className="forecast-temperature-bar"
                  style={{
                    left: `${leftPosition}%`,
                    width: `${barWidth}%`,
                  }}
                />
              </span>

              <span className="forecast-row-max">
                {formatTemperature(max, unit)}
              </span>

              <span className="forecast-row-rain">
                <Droplets size={14} />
                {daily.precipitation_probability_max?.[index] ?? 0}%
              </span>

              <ChevronDown
                className="forecast-row-chevron"
                size={17}
              />

            </button>
          );
        })}

      </div>

      {/* SELECTED DAY GRAPH */}

      {selectedDate && (
        <section className="day-details">

          <div className="day-details-heading">

            <div>
              <span className="forecast-eyebrow">
                HOURLY WEATHER INFORMATION
              </span>

              <h3>
                {new Date(`${selectedDate}T12:00:00`).toLocaleDateString(
                  "en-US",
                  { weekday: "long", month: "long", day: "numeric" }
                )}
              </h3>

              {selectedWeather && SelectedIcon && (
                <div className="selected-day-condition">
                  <SelectedIcon size={23} />
                  <span>{selectedWeather.label}</span>
                </div>
              )}
            </div>

            <button
              type="button"
              className="close-day-details"
              onClick={() => setSelectedDate(null)}
              aria-label="Close daily weather details"
            >
              <X size={19} />
            </button>

          </div>

          {/* GRAPH MEASUREMENT SELECTOR */}

          <div className="graph-options">
            {GRAPH_OPTIONS.map((option) => {
              const OptionIcon = option.icon;

              return (
                <button
                  type="button"
                  key={option.key}
                  className={`graph-option ${activeGraph === option.key ? "active" : ""}`}
                  onClick={() => setActiveGraph(option.key)}
                >
                  <OptionIcon size={15} />
                  {option.label}
                </button>
              );
            })}
          </div>

          {/* GRAPH */}

          <div className="weather-graph-card">

            <div className="weather-graph-heading">
              <div>
                <h4>{graphOption?.label}</h4>
                <p>Hourly measurements throughout the day</p>
              </div>

              {graphHasData && (
                <strong>
                  {graphMin.toFixed(1)} – {graphMax.toFixed(1)}
                  {graphOption?.unit}
                </strong>
              )}
            </div>

            {graphHasData ? (
              <>
                <div className="weather-graph-scroll">

                  <svg
                    viewBox={`0 0 ${graphWidth} ${graphHeight}`}
                    className="weather-line-graph"
                    role="img"
                    aria-label={`${graphOption?.label} graph for selected day`}
                  >

                    {[0, 0.25, 0.5, 0.75, 1].map((fraction) => {
                      const y = top + fraction * plotHeight;

                      const value =
                        graphMax - fraction * graphRange;

                      return (
                        <g key={fraction}>
                          <line
                            x1={left}
                            x2={graphWidth - right}
                            y1={y}
                            y2={y}
                            className="graph-grid-line"
                          />

                          <text
                            x={left - 8}
                            y={y + 4}
                            textAnchor="end"
                            className="graph-axis-label"
                          >
                            {value.toFixed(0)}
                          </text>
                        </g>
                      );
                    })}

                    {points.length > 1 && (
                      <polyline
                        points={points.join(" ")}
                        className="weather-graph-line"
                      />
                    )}

                    {graphValues.map((value, index) => {
                      if (value === null) return null;

                      return (
                        <g key={selectedDayData[index].time}>
                          <circle
                            cx={pointX(index)}
                            cy={pointY(value)}
                            r="5"
                            className="weather-graph-point"
                          />

                          <text
                            x={pointX(index)}
                            y={graphHeight - 12}
                            textAnchor="middle"
                            className="graph-axis-label"
                          >
                            {new Date(
                              selectedDayData[index].time
                            ).toLocaleTimeString([], {
                              hour: "numeric",
                            })}
                          </text>
                        </g>
                      );
                    })}

                  </svg>

                </div>

                <div className="graph-summary">
                  <span>
                    <Activity size={15} />
                    Minimum: {graphMin.toFixed(1)}{graphOption?.unit}
                  </span>

                  <span>
                    Maximum: {graphMax.toFixed(1)}{graphOption?.unit}
                  </span>
                </div>
              </>
            ) : (
              <p className="graph-no-data">
                No hourly {graphOption?.label.toLowerCase()} data is
                available for this day.
              </p>
            )}

          </div>

          {/* HOURLY VALUES */}

          <div className="selected-day-hours">

            <h4>Hourly breakdown</h4>

            <div className="selected-day-hours-list">

              {selectedDayData.map(({ time, index }) => {
                const value = hourly?.[activeGraph]?.[index];

                if (value == null) return null;

                const displayedValue =
                  activeGraph === "temperature_2m" ||
                  activeGraph === "apparent_temperature"
                    ? formatTemperature(Number(value), unit)
                    : `${Number(value).toFixed(1)} ${graphOption?.unit}`;

                return (
                  <div className="selected-hour-item" key={time}>
                    <span>
                      {new Date(time).toLocaleTimeString([], {
                        hour: "numeric",
                      })}
                    </span>

                    <span>
                      {weather?.hourly?.weather_code?.[index] != null
                        ? getWeatherInfo(
                            weather.hourly.weather_code[index]
                          ).label
                        : "Weather"}
                    </span>

                    <strong>{displayedValue}</strong>
                  </div>
                );
              })}

            </div>
          </div>

        </section>
      )}

    </section>
  );
}

export default Forecast;
