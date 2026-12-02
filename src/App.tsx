
import { useState, useEffect } from "react";

import {
  Wind,
  Droplets,
  Thermometer,
  Sun,
  Gauge,
  Umbrella,
  Clock,
  Moon,
  MapPin,
  Search,
} from "lucide-react";

import "./App.css";

// WEATHER DATA INTERFACE

interface WeatherData {
  date: string;
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  windSpeed: number;
  pressure: number;
  uvIndex: number;
  rainProbability: number;
  maxWind: number;
  sunrise: string;
  sunset: string;
  moonrise: string | null;
  moonset: string | null;
  moonPhase: number | null;
  weatherCode: number;

  hourly: {
    time: string;
    temperature: number;
    rawTime: string;
  }[];
}

function App() {

  // STATES

  const [city, setCity] = useState("");
  const [search, setSearch] = useState("");

  const [selectedDay, setSelectedDay] = useState(0);

  const [weather, setWeather] =
    useState<WeatherData | null>(null);

  const [tomorrowWeather, setTomorrowWeather] =
    useState<WeatherData | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");


  // FORMAT TIME

  const formatTime = (time?: string | null) => {

    if (!time) return "--";

    const timePart = time.split("T")[1];

    if (!timePart) return "--";

    const [hour, minute] = timePart.split(":").map(Number);

    const date = new Date(2000, 0, 1, hour, minute);

    return date.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };


  // FORMAT DATE

  const formatDate = (date: string) => {

    const selectedDate = new Date(`${date}T12:00:00`);

    return selectedDate.toLocaleDateString("en-IN", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
  };


  // WEATHER CONDITION

  const getWeatherDescription = (code: number) => {

    if (code === 0) return "Clear";

    if ([1, 2, 3].includes(code)) return "Partly Cloudy";

    if ([45, 48].includes(code)) return "Foggy";

    if ([51, 53, 55, 56, 57].includes(code)) return "Drizzle";

    if ([61, 63, 65, 66, 67].includes(code)) return "Rainy";

    if ([71, 73, 75, 77].includes(code)) return "Snowy";

    if ([80, 81, 82].includes(code)) return "Rain Showers";

    if ([85, 86].includes(code)) return "Snow Showers";

    if ([95, 96, 99].includes(code)) return "Thunderstorm";

    return "Weather Information";
  };


  // GET LOCATION NAME USING REVERSE GEOCODING

  const getLocationName = async (
    latitude: number,
    longitude: number
  ): Promise<string> => {

    const url =
      `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=jsonv2&addressdetails=1`;

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error("Unable to fetch location name");
    }

    const data = await response.json();

    const address = data.address || {};

    const cityName =
      address.city ||
      address.town ||
      address.village ||
      address.municipality ||
      address.county;

    const stateName = address.state;

    if (cityName && stateName) {
      return `${cityName}, ${stateName}`;
    }

    if (cityName) {
      return cityName;
    }

    return address.country || "Unknown Location";
  };


  // FETCH WEATHER USING LATITUDE AND LONGITUDE

  const fetchWeatherByCoordinates = async (
    latitude: number,
    longitude: number,
    locationName: string
  ) => {

    try {

      setLoading(true);
      setError("");

      setWeather(null);
      setTomorrowWeather(null);

      const weatherResponse = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,pressure_msl,wind_speed_10m,uv_index,weather_code&hourly=temperature_2m,relative_humidity_2m,pressure_msl&daily=temperature_2m_max,temperature_2m_min,apparent_temperature_max,uv_index_max,precipitation_probability_max,wind_speed_10m_max,sunrise,sunset,moonrise,moonset,moon_phase,weather_code&forecast_days=2&timezone=auto`
      );

      if (!weatherResponse.ok) {
        throw new Error("Unable to fetch weather data");
      }

      const data = await weatherResponse.json();

      const current = data.current;
      const daily = data.daily;


      // CALCULATE AVERAGE

      const average = (values: (number | null)[]) => {

        const validValues = values.filter(
          (value): value is number =>
            value !== null && value !== undefined
        );

        if (validValues.length === 0) return 0;

        return Math.round(
          validValues.reduce(
            (total, value) => total + value,
            0
          ) / validValues.length
        );
      };


      // PREPARE TODAY AND TOMORROW DATA

      const getDayWeather = (dayIndex: number): WeatherData => {

        const selectedDate = daily.time[dayIndex];


        // HOURLY TEMPERATURE DATA

        const hourlyData = data.hourly.time

          .map((time: string, index: number) => ({

            time: formatTime(time),

            temperature: data.hourly.temperature_2m[index],

            rawTime: time,

          }))

          .filter((item: { rawTime: string }) =>
            item.rawTime.startsWith(selectedDate)
          );


        // PAST 6 HOURS FOR TODAY
        // FIRST 7 HOURS FOR TOMORROW

        const lastSixHours =

          dayIndex === 0

            ? hourlyData

                .filter((item: { rawTime: string }) =>
                  item.rawTime <= current.time
                )

                .slice(-7)

            : hourlyData.slice(0, 7);


        // HOURLY HUMIDITY AND PRESSURE

        const dayHours = data.hourly.time

          .map((time: string, index: number) => ({

            rawTime: time,

            humidity: data.hourly.relative_humidity_2m[index],

            pressure: data.hourly.pressure_msl[index],

          }))

          .filter((item: { rawTime: string }) =>
            item.rawTime.startsWith(selectedDate)
          );


        // RETURN SELECTED DAY WEATHER

        return {

          date: selectedDate,

          temperature:
            dayIndex === 0
              ? current.temperature_2m
              : daily.temperature_2m_max[dayIndex],

          apparentTemperature:
            daily.apparent_temperature_max[dayIndex],

          humidity:
            dayIndex === 0
              ? current.relative_humidity_2m
              : average(
                  dayHours.map((item: any) => item.humidity)
                ),

          windSpeed:
            dayIndex === 0
              ? current.wind_speed_10m
              : daily.wind_speed_10m_max[dayIndex],

          pressure:
            dayIndex === 0
              ? current.pressure_msl
              : average(
                  dayHours.map((item: any) => item.pressure)
                ),

          uvIndex: daily.uv_index_max[dayIndex],

          rainProbability:
            daily.precipitation_probability_max[dayIndex],

          maxWind:
            daily.wind_speed_10m_max[dayIndex],

          sunrise: daily.sunrise[dayIndex],

          sunset: daily.sunset[dayIndex],

          moonrise: daily.moonrise[dayIndex] ?? null,

          moonset: daily.moonset[dayIndex] ?? null,

          moonPhase: daily.moon_phase[dayIndex] ?? null,

          weatherCode:
            dayIndex === 0
              ? current.weather_code
              : daily.weather_code[dayIndex],

          hourly: lastSixHours,

        };

      };


      // SAVE BOTH DAYS WEATHER

      setWeather(getDayWeather(0));

      setTomorrowWeather(getDayWeather(1));

      setSelectedDay(0);

      // SAVE ACTUAL LOCATION NAME

      setCity(locationName);

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong"
      );

    } finally {

      setLoading(false);

    }

  };


  // SEARCH CITY

  const getWeather = async () => {

    if (!search.trim()) {

      setError("Please enter a city name");
      return;

    }

    try {

      setLoading(true);
      setError("");

      const geoResponse = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
          search
        )}&count=1&language=en&format=json`
      );

      if (!geoResponse.ok) {

        throw new Error("Unable to search city");

      }

      const geoData = await geoResponse.json();

      if (!geoData.results || geoData.results.length === 0) {

        throw new Error("City not found. Please try another city.");

      }

      const location = geoData.results[0];

      await fetchWeatherByCoordinates(

        location.latitude,

        location.longitude,

        `${location.name}, ${location.country}`

      );

      setSearch("");

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong"
      );

      setLoading(false);

    }

  };


  // GET CURRENT LOCATION

  const getCurrentLocation = () => {

    if (!navigator.geolocation) {

      setError("Geolocation is not supported by your browser.");
      return;

    }

    setLoading(true);
    setError("");

    navigator.geolocation.getCurrentPosition(

      async (position) => {

        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;

        let locationName = "Current Location";

        try {

          locationName = await getLocationName(
            latitude,
            longitude
          );

        } catch (error) {

          console.error("Location name error:", error);

        }

        await fetchWeatherByCoordinates(
          latitude,
          longitude,
          locationName
        );

      },

      (error) => {

        setLoading(false);

        if (error.code === 1) {

          setError("Please allow location permission.");

        } else if (error.code === 2) {

          setError("Your location is unavailable.");

        } else {

          setError("Unable to get your current location.");

        }

      },

      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      }

    );

  };


  // LOAD WEATHER WHEN WEBSITE OPENS

  useEffect(() => {

    getCurrentLocation();

  }, []);


  // SELECTED WEATHER

  const displayedWeather =

    selectedDay === 0
      ? weather
      : tomorrowWeather;


  // TEMPERATURE HISTORY

  const history = displayedWeather?.hourly ?? [];

  const firstTemp =

    history.length > 0

      ? Math.round(history[0].temperature)

      : null;

  const lastTemp =

    history.length > 0

      ? Math.round(history[history.length - 1].temperature)

      : null;


  // WEATHER CARDS

  const cards = [

    {
      title: "Wind",
      icon: <Wind />,
      value: displayedWeather
        ? `${displayedWeather.maxWind} km/h`
        : "--",
      description: "Maximum wind speed",
    },

    {
      title: "Humidity",
      icon: <Droplets />,
      value: displayedWeather
        ? `${displayedWeather.humidity}%`
        : "--",
      description: "Average humidity",
    },

    {
      title: "Real Feel",
      icon: <Thermometer />,
      value: displayedWeather
        ? `${displayedWeather.apparentTemperature}°C`
        : "--",
      description: "Feels-like temperature",
    },

    {
      title: "UV Index",
      icon: <Sun />,
      value: displayedWeather
        ? displayedWeather.uvIndex
        : "--",
      description: "Maximum UV index",
    },

    {
      title: "Pressure",
      icon: <Gauge />,
      value: displayedWeather
        ? `${displayedWeather.pressure} hPa`
        : "--",
      description: "Average pressure",
    },

    {
      title: "Rain",
      icon: <Umbrella />,
      value: displayedWeather
        ? `${displayedWeather.rainProbability}%`
        : "--",
      description: "Rain probability",
    },

    {
      title: "Temperature History",
      icon: <Clock />,
      value:
        firstTemp !== null && lastTemp !== null
          ? `${firstTemp}° → ${lastTemp}°`
          : "--",
      description:
        selectedDay === 0
          ? "Past 6 hours"
          : "Next 7 hours",
    },

  ];


  // CHART BAR HEIGHTS

  const temperatures = history.map(
    (item) => item.temperature
  );

  const minTemperature =
    temperatures.length > 0
      ? Math.min(...temperatures)
      : 0;

  const maxTemperature =
    temperatures.length > 0
      ? Math.max(...temperatures)
      : 0;

  const temperatureRange =
    maxTemperature - minTemperature || 1;


  // RENDER UI

  return (

    <div className="dashboard">

      <h2 className="dashboard-title">
        Weather Dashboard
      </h2>


      <div className="dashboard-layout">


        {/* LEFT SIDEBAR */}

        <aside className="sidebar">


          {/* SEARCH CITY */}

          <div className="search-box">

            <Search size={18} />

            <input
              type="text"
              placeholder="Search city..."
              value={search}

              onChange={(e) =>
                setSearch(e.target.value)
              }

              onKeyDown={(e) => {

                if (e.key === "Enter") {
                  getWeather();
                }

              }}
            />

          </div>


          <button
            className="search-button"
            onClick={getWeather}
            disabled={loading}
          >

            {loading ? "Searching..." : "Search"}

          </button>


          {error && (

            <p className="error-message">
              {error}
            </p>

          )}


          {/* CURRENT WEATHER */}

          <div className="current-weather">

            <Sun size={55} color="#7489e6" />

            <h1>

              {displayedWeather
                ? `${displayedWeather.temperature}°C`
                : "--"}

            </h1>


            <p>

              {displayedWeather

                ? getWeatherDescription(
                    displayedWeather.weatherCode
                  )

                : loading
                  ? "Loading weather..."
                  : "Weather unavailable"}

            </p>


            <div className="location">

              <MapPin size={17} />

              <span>
                {city || "Detecting location..."}
              </span>

            </div>


            {displayedWeather && (

              <p className="weather-date">

                {formatDate(displayedWeather.date)}

              </p>

            )}

          </div>

        </aside>



        {/* RIGHT CONTENT */}

        <main className="weather-content">


          {/* TODAY AND TOMORROW TABS */}

          <div className="tabs">

            <button
              className={
                selectedDay === 0 ? "active" : ""
              }

              onClick={() => setSelectedDay(0)}

              disabled={!weather}
            >

              Today

            </button>


            <button
              className={
                selectedDay === 1 ? "active" : ""
              }

              onClick={() => setSelectedDay(1)}

              disabled={!tomorrowWeather}
            >

              Tomorrow

            </button>

          </div>



          {/* WEATHER GRID */}

          <div className="weather-grid">


            {cards.map((card) => (
  <div
    className={`weather-card ${
      card.title === "Temperature History"
        ? "temperature-history-card"
        : ""
    }`}
    key={card.title}
  >

                <div className="card-heading">

                  {card.icon}

                  <span>
                    {card.title}
                  </span>

                </div>


                <h2>
                  {card.value}
                </h2>


                <p>
                  {card.description}
                </p>


                {/* TEMPERATURE HISTORY CHART */}
                
                {card.title === "Temperature History" &&

                  displayedWeather &&

                  history.length > 0 && (

                    <div className="temperature-chart">

                      <div
                        style={{
                          display: "flex",
                          alignItems: "flex-end",
                          justifyContent: "space-between",
                          gap: "5px",
                          height: "90px",
                          width: "100%",
                        }}
                      >

                        {history.map((item, index) => {

                          const height =
                            25 +
                            ((item.temperature - minTemperature) /
                              temperatureRange) *
                              65;

                          return (

                            <div
                              key={index}
                              title={`${item.time}: ${item.temperature}°C`}
                              style={{
                                flex: 1,
                                height: `${height}%`,
                                minWidth: "5px",
                                background: "white",
                                borderRadius: "5px 5px 0 0",
                              }}
                            />

                          );

                        })}

                      </div>

                      <p style={{ marginTop: "8px" }}>
                        {history[0]?.time}
                        {" - "}
                        {history[history.length - 1]?.time}
                      </p>

                    </div>

                  )}

              </div>

            ))}



            {/* SUN CARD */}

            <div className="weather-card wide-card sun-card">

              <div className="card-heading">

                <Sun />

                <span>Sun</span>

              </div>


              <div className="sun-moon-details">

                <div>

                  <p>Sunrise</p>

                  <h3>

                    {displayedWeather
                      ? formatTime(displayedWeather.sunrise)
                      : "--"}

                  </h3>

                </div>


                <div>

                  <p>Sunset</p>

                  <h3>

                    {displayedWeather
                      ? formatTime(displayedWeather.sunset)
                      : "--"}

                  </h3>

                </div>

              </div>

            </div>



            {/* MOON CARD */}

            <div className="weather-card wide-card moon-card">

              <div className="card-heading">

                <Moon />

                <span>Moon</span>

              </div>


              <div className="sun-moon-details">

                <div>

                  <p>Moonrise</p>

                  <h3>

                    {displayedWeather?.moonrise
                      ? formatTime(displayedWeather.moonrise)
                      : "--"}

                  </h3>

                </div>


                <div>

                  <p>Moonset</p>

                  <h3>

                    {displayedWeather?.moonset
                      ? formatTime(displayedWeather.moonset)
                      : "--"}

                  </h3>

                </div>

              </div>

            </div>


          </div>



          {/* SELECTED DAY */}

          <p className="selected-day">

            Selected day:{" "}

            <strong>

              {selectedDay === 0 ? "Today" : "Tomorrow"}

            </strong>

          </p>


        </main>

      </div>

    </div>

  );

}

export default App;
