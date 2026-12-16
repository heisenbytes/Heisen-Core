// backend/utilities/general/logger.js
import pino from "pino";
import { redactSensitiveData, redactText } from "../logging/redact-log.js";

/**
 * Centralized Logger Service using Pino.
 * Provides structured JSON output for production and readable output for development.
 * 
 * Usage:
 * import logger from "./utilities/general/logger.js";
 * logger.info("message");
 * logger.error({ err }, "error message");
 * logger.info({ metadata: "data" }, "message with metadata");
 *
 * Pino's logMethod hook redacts credential/token/email values before the log
 * entry is serialized. Logging remains enabled; only sensitive values are removed.
 */

const isProduction = process.env.NODE_ENV === "production";

const logger = pino({
  level: process.env.LOG_LEVEL || "info",
  base: {
    env: process.env.NODE_ENV,
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  hooks: {
    logMethod(args, method) {
      if (args.length > 0) {
        if (typeof args[0] === "string") {
          args[0] = redactText(args[0]);
        } else if (typeof args[0] === "object") {
          args[0] = redactSensitiveData(args[0]);
        }
      }

      if (args.length > 1) {
        if (typeof args[1] === "string") {
          args[1] = redactText(args[1]);
        } else if (typeof args[1] === "object") {
          args[1] = redactSensitiveData(args[1]);
        }
      }

      return method.apply(this, args);
    },
  },
});

export default logger;
