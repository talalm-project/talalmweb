import React, { useState } from "react";
import { getInputClassName, hasFormError, renderInputErrors } from "./helpers/AppHelper";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowRight, faEnvelope, faEye, faEyeSlash, faLock, faMicrochip, faServer
} from "@fortawesome/free-solid-svg-icons";
import { login, createSessionAndRedirect } from "./services/AuthService";

const Waveform = () => (
  <svg className="login-wave" viewBox="0 0 1440 540" preserveAspectRatio="none" aria-hidden="true">
    {Array.from({ length: 40 }, (_, i) => (
      <path
        key={i}
        d={`M0 ${155 + i * 6}
          C240 ${-130 + i * 13} 290 ${610 - i * 10} 600 ${270 + i}
          S940 ${530 - i * 13} 1120 ${275 - i * 2}
          S1320 ${65 + i * 11} 1440 ${193 + i * 5}`}
      />
    ))}
  </svg>
);

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async (event) => {
    event.preventDefault();
    if (isLoading) return;

    setErrors({});
    setIsLoading(true);
    try {
      const { data } = await login({ email, password });
      createSessionAndRedirect(data);
    } catch (error) {
      const data = error.response?.data;
      if (Array.isArray(data?.email) || Array.isArray(data?.password)) {
        setErrors(data);
      } else {
        setErrors({
          message: error.response
            ? "Sign-in failed. Check your email and password and try again."
            : "Couldn’t reach the server. Check your connection and try again."
        });
      }
      setIsLoading(false);
    }
  };

  return (
    <main className="auth-screen login-screen">
      <Waveform />
      <div className="login-shell">
        <div className="login-brand d-flex align-items-center justify-content-center">
          <FontAwesomeIcon icon={faMicrochip} />
          TalaLM
        </div>

        <form className="login-form" onSubmit={handleLogin} aria-labelledby="login-title">
          <h1 id="login-title">Sign in</h1>
          <p>Access your research workspace.</p>

          <label htmlFor="login-email">Email address</label>
          <div className="login-field">
            <FontAwesomeIcon icon={faEnvelope} />
            <input
              id="login-email"
              name="email"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              required
              disabled={isLoading}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={getInputClassName(errors, "email")}
              aria-invalid={!!hasFormError(errors, "email")}
              aria-describedby="login-email-error"
            />
          </div>
          <div id="login-email-error" role="alert">{renderInputErrors(errors, "email")}</div>

          <label htmlFor="login-password">Password</label>
          <div className="login-field">
            <FontAwesomeIcon icon={faLock} />
            <input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              autoComplete="current-password"
              required
              disabled={isLoading}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={getInputClassName(errors, "password")}
              aria-invalid={!!hasFormError(errors, "password")}
              aria-describedby="login-password-error"
            />
            <button
              className="login-reveal"
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword(!showPassword)}
            >
              <FontAwesomeIcon icon={showPassword ? faEyeSlash : faEye} />
            </button>
          </div>
          <div id="login-password-error" role="alert">{renderInputErrors(errors, "password")}</div>

          {errors.message && <div className="invalid-feedback" role="alert">{errors.message}</div>}
          <button
            className="btn btn-primary login-submit w-100 d-flex align-items-center justify-content-center gap-2"
            type="submit"
            disabled={isLoading}
          >
            <span aria-live="polite">{isLoading ? "Signing in…" : "Sign in"}</span>
            <FontAwesomeIcon icon={faArrowRight} />
          </button>
        </form>

        <div className="login-api-base">
          <FontAwesomeIcon icon={faServer} className="me-2" />
          <span className="visually-hidden">API server </span>
          {API_BASE_URL}
        </div>
      </div>
    </main>
  );
};

export default Login;
