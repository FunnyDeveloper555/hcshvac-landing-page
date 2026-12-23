"use strict";

/**
 * Generates localized Pozitive Heating & Cooling, Inc. editorial content from a BE product.
 * @param {Object} p - Shared BE product record.
 * @returns {{ shortDesc: string, badges: Array<string>, sections: Array<{ heading: string, text: string }> }}
 */
export function getProductEditorial(p) {
  const brand = p.brand || "OEM Certified";
  const name = p.name || "HVAC Equipment";
  const cat = p.category || "";
  const eff = p.efficiency || "High Efficiency";

  if (cat === "systems" || cat === "furnaces" || /condenser|boiler|furnace/i.test(name)) {
    return {
      shortDesc: `${brand} ${name} is engineered for Northern Illinois climate swings from sub-zero Shorewood winters to humid 95°F summers, delivering quiet airflow and dependable energy savings.`,
      badges: ["DOE North Compliant", "Shorewood Climate Tested", "Extended Warranty Ready", "ComEd / Nicor Rebate Guidance"],
      sections: [
        {
          heading: "1. Engineering & Mechanical Architecture",
          text: `The ${brand} ${name} combines heavy-gauge insulated cabinet construction with high-efficiency heat exchange surfaces to maintain steady indoor temperatures across Will and Kendall County homes.`
        },
        {
          heading: "2. Efficiency & Real-World Operating Value",
          text: `Rated at ${eff}, upgrading older 65% to 80% AFUE equipment can cut seasonal heating and cooling operating waste while eliminating cold air blow and uneven rooms.`
        },
        {
          heading: "3. Pozitive Certified Shorewood Installation Protocol",
          text: "Every installation includes ACCA Manual J sizing, custom in-house sheet metal plenum transitions when needed, combustion and static pressure testing, and factory warranty registration."
        }
      ]
    };
  }

  if (cat === "filters" || /filter/i.test(name)) {
    return {
      shortDesc: `${brand} ${name} captures airborne dust, allergens, pet dander, and fine particulates while preserving healthy static pressure across residential ductwork.`,
      badges: ["Whole-Home IAQ Specialist", "Low Static Pressure Drop", "Allergen & Dust Protection", "Aprilaire / Respicare Ready"],
      sections: [
        {
          heading: "1. Filtration Performance & Indoor Air Health",
          text: `Engineered for modern ECM and multi-speed blowers, the ${name} helps keep coils clean and indoor air fresher throughout Illinois heating and cooling seasons.`
        },
        {
          heading: "2. Recommended Shorewood Replacement Schedule",
          text: "Check filters monthly during heavy winter furnace and summer AC runtimes; replace every 60 to 90 days or pair with a Pozitive preventive service agreement."
        }
      ]
    };
  }

  if (cat === "thermostats" || /thermostat/i.test(name)) {
    return {
      shortDesc: `${brand} ${name} delivers precise temperature control, programmable comfort schedules, and remote Wi-Fi monitoring—professionally wired by Pozitive technicians.`,
      badges: ["Precision Comfort Control", "Multi-Stage Compatible", "Pro C-Wire Verification", "Utility Rebate Ready"],
      sections: [
        {
          heading: "1. Smart Scheduling & Lower Utility Bills",
          text: `The ${name} reduces unnecessary runtime and tailors daily heating and cooling setbacks to your Shorewood household routine.`
        },
        {
          heading: "2. Professional Wiring & Zoning Setup",
          text: "Our Shorewood team verifies 24V common wire power, tests multi-stage furnace and AC staging, and walks you through mobile app operation."
        }
      ]
    };
  }

  return {
    shortDesc: `Genuine OEM ${name} manufactured by ${brand}. Built to exact electrical and mechanical tolerances to restore safe, reliable performance on residential and commercial HVAC equipment.`,
    badges: ["Genuine OEM Component", "Factory Tolerance Match", "Technician Tested", "Shorewood Stocked Vans"],
    sections: [
      {
        heading: "1. OEM Fit & System Protection",
        text: `Installing factory-specified ${brand} parts protects motor amperage, ignition safety, and ongoing eligibility for manufacturer limited warranties.`
      },
      {
        heading: "2. Stocked Shorewood Service Fleet",
        text: "Pozitive Heating & Cooling, Inc. stocks universal igniters, flame sensors, dual capacitors, and blower controls for rapid repair across Shorewood, Joliet, Plainfield, and Naperville. Call (815) 909-5272."
      }
    ]
  };
}
