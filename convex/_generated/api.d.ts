/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as admins from "../admins.js";
import type * as analytics from "../analytics.js";
import type * as applicationStatuses from "../applicationStatuses.js";
import type * as applications from "../applications.js";
import type * as careProducts from "../careProducts.js";
import type * as crons from "../crons.js";
import type * as dashboard from "../dashboard.js";
import type * as dataManagement from "../dataManagement.js";
import type * as googleSheets from "../googleSheets.js";
import type * as http from "../http.js";
import type * as maeumChatbot from "../maeumChatbot.js";
import type * as maeumContracts from "../maeumContracts.js";
import type * as maeumGifts from "../maeumGifts.js";
import type * as maeumRetention from "../maeumRetention.js";
import type * as partners from "../partners.js";
import type * as products from "../products.js";
import type * as promotions from "../promotions.js";
import type * as recordings from "../recordings.js";
import type * as requests from "../requests.js";
import type * as resources from "../resources.js";
import type * as retention from "../retention.js";
import type * as retention2 from "../retention2.js";
import type * as retention3 from "../retention3.js";
import type * as retentionMatcher from "../retentionMatcher.js";
import type * as settings from "../settings.js";
import type * as sms from "../sms.js";
import type * as telegram from "../telegram.js";
import type * as utils from "../utils.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  admins: typeof admins;
  analytics: typeof analytics;
  applicationStatuses: typeof applicationStatuses;
  applications: typeof applications;
  careProducts: typeof careProducts;
  crons: typeof crons;
  dashboard: typeof dashboard;
  dataManagement: typeof dataManagement;
  googleSheets: typeof googleSheets;
  http: typeof http;
  maeumChatbot: typeof maeumChatbot;
  maeumContracts: typeof maeumContracts;
  maeumGifts: typeof maeumGifts;
  maeumRetention: typeof maeumRetention;
  partners: typeof partners;
  products: typeof products;
  promotions: typeof promotions;
  recordings: typeof recordings;
  requests: typeof requests;
  resources: typeof resources;
  retention: typeof retention;
  retention2: typeof retention2;
  retention3: typeof retention3;
  retentionMatcher: typeof retentionMatcher;
  settings: typeof settings;
  sms: typeof sms;
  telegram: typeof telegram;
  utils: typeof utils;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
