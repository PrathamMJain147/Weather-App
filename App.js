import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import axios from "axios";
import * as Location from "expo-location";
import * as Notifications from "expo-notifications";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  ImageBackground,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

const API_KEY = "11f8317e459a2532f37d86f1754efc6a";

export default function App() {
  const [weather, setWeather] = useState(null);
  const [forecast, setForecast] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [backgroundImage, setBackgroundImage] = useState(null);

  useEffect(() => {
    loadCachedWeather();
    requestNotificationPermission();
    fetchCurrentLocationWeather();
  }, []);

  const requestNotificationPermission = async () => {
    await Notifications.requestPermissionsAsync();
  };

  const sendNotification = async () => {
    if (!weather) return;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: `Weather Update for ${weather.name}`,
        body: `Temp: ${Math.round(weather.main.temp)}°C - ${weather.weather[0].description}`,
      },
      trigger: null,
    });
  };

  const loadCachedWeather = async () => {
    try {
      const cached = await AsyncStorage.getItem("weatherData");
      if (cached) {
        const parsed = JSON.parse(cached);
        setWeather(parsed.weather);
        setForecast(parsed.forecast);
      }
    } catch (e) {}
  };

  const cacheWeather = async (weather, forecast) => {
    try {
      await AsyncStorage.setItem(
        "weatherData",
        JSON.stringify({ weather, forecast })
      );
    } catch (e) {}
  };

  const fetchCurrentLocationWeather = async () => {
    try {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setError("Permission denied");
        setLoading(false);
        return;
      }

      const loc = await Location.getCurrentPositionAsync({});
      fetchWeatherByCoords(loc.coords.latitude, loc.coords.longitude);
    } catch (e) {
      setError("Failed to get location");
      setLoading(false);
    }
  };

  const fetchWeatherByCoords = async (lat, lon) => {
    try {
      setLoading(true);

      const res = await axios.get(
        "https://api.openweathermap.org/data/2.5/weather",
        {
          params: { lat, lon, units: "metric", appid: API_KEY },
        }
      );

      setWeather(res.data);
      updateBackground(res.data.weather[0].main);

      const forecastRes = await axios.get(
        "https://api.openweathermap.org/data/2.5/forecast",
        { params: { lat, lon, units: "metric", appid: API_KEY } }
      );

      const list = forecastRes.data.list;
      const grouped = {};

      list.forEach((item) => {
        const date = item.dt_txt.split(" ")[0];
        if (!grouped[date]) grouped[date] = [];
        grouped[date].push(item);
      });

      const daily = Object.keys(grouped).map((date) => {
        const items = grouped[date];
        return (
          items.find((i) => i.dt_txt.includes("12:00:00")) ||
          items[Math.floor(items.length / 2)]
        );
      });

      const nextDays = daily.slice(1, 6);
      setForecast(nextDays);

      cacheWeather(res.data, nextDays);
      setLoading(false);
    } catch (e) {
      setError("Failed to fetch weather");
      setLoading(false);
    }
  };

  const fetchWeatherByCity = async () => {
    if (!search.trim()) return;

    try {
      setLoading(true);

      const res = await axios.get(
        "https://api.openweathermap.org/data/2.5/weather",
        {
          params: { q: search, units: "metric", appid: API_KEY },
        }
      );

      setWeather(res.data);
      updateBackground(res.data.weather[0].main);

      const lat = res.data.coord.lat;
      const lon = res.data.coord.lon;

      const forecastRes = await axios.get(
        "https://api.openweathermap.org/data/2.5/forecast",
        { params: { lat, lon, units: "metric", appid: API_KEY } }
      );

      const list = forecastRes.data.list;
      const grouped = {};

      list.forEach((item) => {
        const date = item.dt_txt.split(" ")[0];
        if (!grouped[date]) grouped[date] = [];
        grouped[date].push(item);
      });

      const daily = Object.keys(grouped).map((date) => {
        const items = grouped[date];
        return (
          items.find((i) => i.dt_txt.includes("12:00:00")) ||
          items[Math.floor(items.length / 2)]
        );
      });

      const nextDays = daily.slice(1, 6);
      setForecast(nextDays);

      cacheWeather(res.data, nextDays);
      setLoading(false);
    } catch (e) {
      setError("City not found");
      setLoading(false);
    }
  };

  const updateBackground = (weatherMain) => {
    if (weatherMain === "Clear") setBackgroundImage(require("./assets/images/sunny.jpg"));
    else if (weatherMain === "Clouds") setBackgroundImage(require("./assets/images/cloudy.jpg"));
    else if (weatherMain === "Rain") setBackgroundImage(require("./assets/images/rainy.jpg"));
    else setBackgroundImage(require("./assets/images/thunder.jpg"));
  };

  if (loading)
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="white" />
        <Text style={{ color: "white", marginTop: 10 }}>Loading...</Text>
      </View>
    );

  if (error)
    return (
      <View style={styles.center}>
        <Text style={{ color: "red" }}>{error}</Text>
      </View>
    );

  return (
    <ImageBackground
      source={backgroundImage}
      style={styles.container}
      imageStyle={{ opacity: 0.8 }}
    >
      {/* SEARCH BAR */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={22} color="white" />
        <TextInput
          placeholder="Search city..."
          placeholderTextColor="white"
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={fetchWeatherByCity}
        />
      </View>

      {/* CURRENT WEATHER */}
      <View style={styles.header}>
        <Text style={styles.city}>{weather.name}</Text>
        <Text style={styles.temp}>{Math.round(weather.main.temp)}°C</Text>
        <Text style={styles.desc}>{weather.weather[0].description}</Text>
      </View>

      {/* INFO CARDS */}
      <View style={styles.box}>
        <Text style={styles.boxTitle}>Humidity</Text>
        <Text style={styles.boxValue}>{weather.main.humidity}%</Text>
      </View>

      <View style={styles.box}>
        <Text style={styles.boxTitle}>Wind Speed</Text>
        <Text style={styles.boxValue}>{weather.wind.speed} m/s</Text>
      </View>

      {/* 5-DAY FORECAST */}
      <Text style={styles.forecastTitle}>5-Day Forecast</Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginTop: 10 }}
      >
        {forecast.map((day, index) => {
          const date = new Date(day.dt * 1000);
          const dayName = date.toLocaleDateString("en-US", {
            weekday: "short",
          });

          const main = day.weather[0].main;
          let icon = "sunny-outline";

          if (main === "Clouds") icon = "cloud-outline";
          if (main === "Rain") icon = "rainy-outline";
          if (main === "Thunderstorm") icon = "thunderstorm-outline";
          if (main === "Snow") icon = "snow-outline";
          if (main === "Drizzle") icon = "rainy-outline";

          return (
            <View key={index} style={styles.card}>
              <Text style={styles.cardDay}>{dayName}</Text>
              <Ionicons name={icon} size={32} color="#fff" />
              <Text style={styles.cardTemp}>{Math.round(day.main.temp)}°C</Text>
              <Text style={styles.cardDesc}>{main}</Text>
            </View>
          );
        })}
      </ScrollView>

      {/* NOTIFICATION BUTTON */}
      <TouchableOpacity style={styles.notifyButton} onPress={sendNotification}>
        <Text style={styles.notifyText}>Send Weather Alert</Text>
      </TouchableOpacity>
    </ImageBackground>
  );
}

/* ----------------❤️ STYLES ---------------- */

const styles = StyleSheet.create({
  center: {
    flex: 1,
    backgroundColor: "#1E90FF",
    justifyContent: "center",
    alignItems: "center",
  },

  container: {
    flex: 1,
    paddingTop: 60,
    paddingHorizontal: 20,
  },

  searchContainer: {
    flexDirection: "row",
    backgroundColor: "rgba(0,0,0,0.3)",
    padding: 12,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 20,
  },

  searchInput: {
    flex: 1,
    marginLeft: 10,
    color: "white",
    fontSize: 16,
  },

  header: {
    alignItems: "center",
    marginBottom: 40,
  },

  city: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#fff",
  },

  temp: {
    fontSize: 70,
    fontWeight: "bold",
    color: "#fff",
  },

  desc: {
    fontSize: 22,
    color: "#f2f2f2",
    marginTop: 5,
    textTransform: "capitalize",
  },

  box: {
    backgroundColor: "rgba(255,255,255,0.2)",
    padding: 20,
    borderRadius: 20,
    marginVertical: 10,
  },

  boxTitle: {
    fontSize: 18,
    color: "#fff",
  },

  boxValue: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#fff",
  },

  forecastTitle: {
    marginTop: 15,
    fontSize: 22,
    fontWeight: "600",
    color: "white",
  },

  card: {
    width: 110,
    backgroundColor: "rgba(255,255,255,0.2)",
    marginRight: 15,
    padding: 15,
    borderRadius: 15,
    alignItems: "center",
  },

  cardDay: {
    fontSize: 18,
    color: "#fff",
    fontWeight: "600",
    marginBottom: 10,
  },

  cardTemp: {
    fontSize: 26,
    color: "#fff",
    fontWeight: "bold",
    marginVertical: 5,
  },

  cardDesc: {
    fontSize: 16,
    color: "#f0f0f0",
  },

  notifyButton: {
    backgroundColor: "rgba(0,0,0,0.5)",
    padding: 15,
    borderRadius: 15,
    alignItems: "center",
    marginTop: 20,
  },

  notifyText: {
    color: "white",
    fontSize: 18,
    fontWeight: "600",
  },
});
