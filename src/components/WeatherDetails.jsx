
import {
  Thermometer, Droplets, Wind, Gauge,
  CloudRain, Sun, Sunrise, Sunset
} from "lucide-react";

function WeatherDetails({ weather }) {
  if (!weather) return null;

  const current = weather.current;
  const daily = weather.daily;

  const details = [
    {
      title: "Feels Like",
      value: `${Math.round(current.apparent_temperature)}°C`,
      icon: Thermometer,
    },
    {
      title: "Humidity",
      value: `${current.relative_humidity_2m}%`,
      icon: Droplets,
    },
    {
      title: "Wind Speed",
      value: `${Math.round(current.wind_speed_10m)} km/h`,
      icon: Wind,
    },
    {
      title: "Pressure",
      value: `${Math.round(current.surface_pressure)} hPa`,
      icon: Gauge,
    },
    {
      title: "Precipitation",
      value: `${current.precipitation} mm`,
      icon: CloudRain,
    },
    {
      title: "UV Index",
      value: daily.uv_index_max?.[0] ?? "--",
      icon: Sun,
    },
  ];

  const formatTime = (value) => {
    if (!value) return "--:--";

    return new Date(value).toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      timeZone: weather.timezone,
    });
  };

  return (
    <>
      <section className="weather-details">
        {details.map((item) => {
          const Icon = item.icon;

          return (
            <div className="detail-item" key={item.title}>
              <div className="detail-icon">
                <Icon size={25} />
              </div>

              <div className="detail-text">
                <span>{item.title}</span>
                <strong>{item.value}</strong>
              </div>
            </div>
          );
        })}
      </section>

      <section className="sun-card">
        <div>
          <Sunrise size={26} />
          <div>
            <span>Sunrise</span>
            <strong>{formatTime(daily.sunrise?.[0])}</strong>
          </div>
        </div>

        <div>
          <Sunset size={26} />
          <div>
            <span>Sunset</span>
            <strong>{formatTime(daily.sunset?.[0])}</strong>
          </div>
        </div>

        <div>
          <Sun size={26} />
          <div>
            <span>UV Index</span>
            <strong>{daily.uv_index_max?.[0] ?? "--"}</strong>
          </div>
        </div>
      </section>
    </>
  );
}

export default WeatherDetails;
