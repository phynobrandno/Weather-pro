
import {
  ArrowLeft,
  CalendarDays,
  Clock,
  Droplets,
  Wind,
  Thermometer,
  CloudRain,
  Sun,
  Sunset,
  Sunrise,
  Gauge,
  Eye,
  Cloud,
  Compass,
  Umbrella,
  Waves,
} from "lucide-react";

import { getWeatherInfo } from "./CurrentWeather";
import { formatTemperature } from "./temperature";
import "./DayForecastPage.css";

function DayForecastPage({
  weather,
  location,
  selectedDate,
  onBack,
  unit = "C",
}) {
  if (!weather?.daily || !weather?.hourly || !selectedDate) {
    return null;
  }

  const daily = weather.daily;
  const hourly = weather.hourly;

  const selectedIndex = daily.time.indexOf(selectedDate);

  if (selectedIndex === -1) return null;

  const getFullDate = (date) => {
    return new Date(`${date}T12:00:00`).toLocaleDateString(
      "en-US",
      {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }
    );
  };

  const formatTime = (time) => {
    if (!time) return "--";

    const timePart = time.split("T")[1];

    if (!timePart) return "--";

    const [hours, minutes] = timePart.split(":");
    const hour = Number(hours);

    return `${hour % 12 || 12}:${minutes} ${
      hour >= 12 ? "PM" : "AM"
    }`;
  };

  const selectedHours = hourly.time
    .map((time, index) => ({ time, index }))
    .filter(({ time }) => time.startsWith(selectedDate));

  const weatherInfo = getWeatherInfo(
    daily.weather_code[selectedIndex]
  );

  const SelectedIcon = weatherInfo.Icon;

  const sunrise = daily.sunrise?.[selectedIndex];
  const sunset = daily.sunset?.[selectedIndex];

  const maxTemp = daily.temperature_2m_max[selectedIndex];
  const minTemp = daily.temperature_2m_min[selectedIndex];

  const rainChance =
    daily.precipitation_probability_max?.[selectedIndex] ?? 0;

  const uvIndex = daily.uv_index_max?.[selectedIndex];

  const getValue = (value, suffix = "") => {
    return value !== undefined && value !== null
      ? `${Math.round(value)}${suffix}`
      : "--";
  };

  return (
    <main className="day-forecast-page">

      <button
        type="button"
        className="day-back-button"
        onClick={onBack}
      >
        <ArrowLeft size={19} />
        Back to Weather Dashboard
      </button>

      <section className="day-page-intro">

        <div className="day-page-icon">
          <CalendarDays size={30} />
        </div>

        <span className="day-page-eyebrow">
          WEATHER PRO / DAILY FORECAST
        </span>

        <h1>{getFullDate(selectedDate)}</h1>

        <p>
          Complete weather information for {location?.name}
          {location?.country ? `, ${location.country}` : ""}.
        </p>

      </section>

      <section className="day-main-card">

        <div className="day-main-left">

          <span className="day-main-label">
            DAILY WEATHER SUMMARY
          </span>

          <div className="day-main-weather">

            <SelectedIcon
              size={85}
              strokeWidth={1.3}
              className="day-main-weather-icon"
            />

            <div>
              <h2>
                {formatTemperature(maxTemp, unit)}
                <span> / {formatTemperature(minTemp, unit)}</span>
              </h2>

              <h3>{weatherInfo.label}</h3>

              <p>{location?.name}</p>
            </div>

          </div>

        </div>

        <div className="day-main-right">

          <div>
            <Sun size={21} />
            <span>Highest temperature</span>
            <strong>{formatTemperature(maxTemp, unit)}</strong>
          </div>

          <div>
            <Thermometer size={21} />
            <span>Lowest temperature</span>
            <strong>{formatTemperature(minTemp, unit)}</strong>
          </div>

          <div>
            <Droplets size={21} />
            <span>Maximum rain chance</span>
            <strong>{rainChance}%</strong>
          </div>

          <div>
            <Gauge size={21} />
            <span>Maximum UV index</span>
            <strong>{getValue(uvIndex)}</strong>
          </div>

        </div>

      </section>

      <section className="day-sun-card">

        <div>
          <Sunrise size={30} />

          <div>
            <span>Sunrise</span>
            <strong>{sunrise ? formatTime(sunrise) : "--"}</strong>
          </div>
        </div>

        <div>
          <Sunset size={30} />

          <div>
            <span>Sunset</span>
            <strong>{sunset ? formatTime(sunset) : "--"}</strong>
          </div>
        </div>

        <div>
          <Umbrella size={30} />

          <div>
            <span>Rain probability</span>
            <strong>{rainChance}%</strong>
          </div>
        </div>

      </section>

      <section className="day-hourly-section">

        <div className="day-hourly-heading">

          <div>
            <span className="day-page-eyebrow">
              24-HOUR WEATHER INFORMATION
            </span>

            <h2>Hourly Weather Forecast</h2>

            <p>
              See how the weather changes throughout the day.
            </p>
          </div>

          <div className="hourly-total">
            <Clock size={17} />
            {selectedHours.length} Hours
          </div>

        </div>

        {selectedHours.length > 0 ? (

          <div className="day-hourly-grid">

            {selectedHours.map(({ time, index }) => {
              const info = getWeatherInfo(
                hourly.weather_code[index]
              );

              const Icon = info.Icon;
              const isDay = hourly.is_day?.[index];

              return (
                <article className="day-hour-card" key={time}>

                  <div className="day-hour-time">
                    <Clock size={15} />
                    <strong>{formatTime(time)}</strong>
                  </div>

                  <div className="day-hour-weather">

                    <Icon size={43} strokeWidth={1.4} />

                    <h3>
                      {formatTemperature(
                        hourly.temperature_2m[index],
                        unit
                      )}
                    </h3>

                    <span>{info.label}</span>

                    <small>
                      {isDay === 1 ? "Daytime" : "Nighttime"}
                    </small>

                  </div>

                  <div className="day-hour-divider" />

                  <div className="day-hour-detail">
                    <Thermometer size={16} />
                    <span>Feels like</span>
                    <strong>
                      {formatTemperature(
                        hourly.apparent_temperature?.[index],
                        unit
                      )}
                    </strong>
                  </div>

                  <div className="day-hour-detail">
                    <Droplets size={16} />
                    <span>Humidity</span>
                    <strong>
                      {getValue(
                        hourly.relative_humidity_2m?.[index],
                        "%"
                      )}
                    </strong>
                  </div>

                  <div className="day-hour-detail">
                    <CloudRain size={16} />
                    <span>Rain chance</span>
                    <strong>
                      {getValue(
                        hourly.precipitation_probability?.[index],
                        "%"
                      )}
                    </strong>
                  </div>

                  <div className="day-hour-detail">
                    <Waves size={16} />
                    <span>Precipitation</span>
                    <strong>
                      {getValue(
                        hourly.precipitation?.[index],
                        " mm"
                      )}
                    </strong>
                  </div>

                  <div className="day-hour-detail">
                    <Wind size={16} />
                    <span>Wind speed</span>
                    <strong>
                      {getValue(
                        hourly.wind_speed_10m?.[index],
                        " km/h"
                      )}
                    </strong>
                  </div>

                  <div className="day-hour-detail">
                    <Compass size={16} />
                    <span>Wind direction</span>
                    <strong>
                      {getValue(
                        hourly.wind_direction_10m?.[index],
                        "°"
                      )}
                    </strong>
                  </div>

                  <div className="day-hour-detail">
                    <Sun size={16} />
                    <span>UV index</span>
                    <strong>
                      {getValue(hourly.uv_index?.[index])}
                    </strong>
                  </div>

                  <div className="day-hour-detail">
                    <Cloud size={16} />
                    <span>Cloud cover</span>
                    <strong>
                      {getValue(
                        hourly.cloud_cover?.[index],
                        "%"
                      )}
                    </strong>
                  </div>

                  <div className="day-hour-detail">
                    <Eye size={16} />
                    <span>Daylight</span>
                    <strong>
                      {isDay === 1 ? "Yes" : "No"}
                    </strong>
                  </div>

                </article>
              );
            })}

          </div>

        ) : (

          <div className="day-hourly-empty">
            No hourly weather information is available for this day.
          </div>

        )}

        <div className="day-forecast-note">
          <Gauge size={17} />

          <span>
            Weather forecasts are provided by Open-Meteo.
            Times are displayed in the selected location's local timezone.
          </span>
        </div>

      </section>

      <div className="day-bottom-action">
        <button
          type="button"
          className="day-back-button"
          onClick={onBack}
        >
          <ArrowLeft size={19} />
          Return to Weather Dashboard
        </button>
      </div>

    </main>
  );
}

export default DayForecastPage;
