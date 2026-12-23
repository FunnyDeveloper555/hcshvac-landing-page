"use strict";

/**
 * Centralized API endpoint definitions for Pozitive Heating & Cooling, Inc.
 * Swap `productsCatalog.url` to `/api/v1/products` when connected to live BE.
 *
 * @typedef {Object} EndpointConfig
 * @property {string} url - Endpoint or local static JSON fixture path.
 * @property {string} method - HTTP verb.
 * @property {string} requestType - Expected query parameters or request body.
 * @property {string} responseType - Expected JSON response payload shape.
 */

/** @type {Record<string, EndpointConfig>} */
export const API_ENDPOINTS = {
  /**
   * Fetch the full HVAC_PRODUCTS array matching the shared BE schema (32 fields).
   * Fields: id, name, brand, category, originalCategory, tag, tagClass, efficiency,
   * btu, series, primaryImage, primaryCaption, thumbnails, spot_text, status,
   * is_part, price_from, isDiscontinued, discontinuedType, alternativeItemNumber,
   * alternativeProductId, installedPrice, specialOrder, vendors, variants,
   * promo_title, promo_description, placeholders, specs, avgRating, reviewCount,
   * reviews.
   */
  productsCatalog: {
    url: "../assets/data/products.json",
    method: "GET",
    requestType: "Optional query filters (?category, ?brand, ?id)",
    responseType: "Array<HvacProduct>"
  }
};
