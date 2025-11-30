"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// This file must be imported first to load environment variables
var dotenv_1 = require("dotenv");
var path_1 = require("path");
(0, dotenv_1.config)({ path: (0, path_1.resolve)(process.cwd(), '.env.local') });
