import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  route("home", "./routes/home.tsx"),
  route("login", "./routes/login.tsx"),
  route("forgot-password", "./routes/forgot-password.tsx"),
  route("reset-password", "./routes/reset-password.tsx"),
  route("privacy", "./routes/privacy.tsx"),
  route("support", "./routes/support.tsx"),
  route("s/:token", "./routes/shared.tsx"),
  route("", "./protectedRoute/protectedRoute.tsx", [
    index("./routes/astrology.tsx"),
    route("chart-viewer", "./routes/chart-viewer.tsx"),
    route("compare", "./routes/compare.tsx"),
    route("profile", "./routes/profile.tsx"),
    route("meet", "./routes/meet.tsx"),
    route("releasing", "./routes/releasing.tsx"),
    route("monthly-horoscope", "./routes/monthly-horoscope.tsx"),
    route("horoscopes", "./routes/horoscopes.tsx"),
    route("plus", "./routes/plus.tsx"),
  ]),
] satisfies RouteConfig;
