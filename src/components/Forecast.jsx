
import {
  CalendarDays,
  Droplets,
  ArrowRight,
} from "lucide-react";

import { getWeatherInfo } from "./CurrentWeather";
import { formatTemperature } from "./temperature";

function Forecast({
  weather,
  location,
  onSelectDay,
  unit = "C",
}) {
  if (!weather?.daily) return null;

  const daily = weather.daily;

  const getDay = (date, index) => {
    if (index === 0) return "Today";
    if (index === 1) return "Tomorrow";

    return new Date(`${date}T12:00:00`).toLocaleDateString(
      "en-US",
      { weekday: "long" }
    );
  };

  return (
    <section className="forecast-section">

      <div className="section-heading">
        <div>
          <h2>7-Day Forecast</h2>

          <p>
            Select any day to explore its complete hourly
            weather forecast for {location?.name}.
          </p>
        </div>

        <div className="forecast-label">
          <CalendarDays size={17} />
          7 Days
        </div>
      </div>

      <div className="forecast-grid">

        {daily.time.map((date, index) => {
          const weatherInfo = getWeatherInfo(
            daily.weather_code[index]
          );

          const Icon = weatherInfo.Icon;

          return (
            <button
              type="button"
              className={`forecast-card ${
                index === 0 ? "today-card" : ""
              }`}
              key={date}
              onClick={() => onSelectDay(date)}
              aria-label={`View forecast for ${getDay(date, index)}`}
            >

              <span className="forecast-day">
                {getDay(date, index)}
              </span>

              <Icon
                className="forecast-weather-icon"
                size={39}
                strokeWidth={1.5}
              />

              <span className="forecast-condition">
                {weatherInfo.label}
              </span>

              <div className="forecast-temperatures">
                <strong>
                  {formatTemperature(
                    daily.temperature_2m_max[index],
                    unit
                  )}
                </strong>

                <span>
                  {formatTemperature(
                    daily.temperature_2m_min[index],
                    unit
                  )}
                </span>
              </div>

              <div className="rain-chance">
                <Droplets size={14} />

                {daily.precipitation_probability_max?.[index] ?? 0}%
              </div>

              <span className="forecast-view-more">
                View details <ArrowRight size={13} />
              </span>

            </button>
          );
        })}

      </div>
    </section>
  );
}

export default Forecast;
