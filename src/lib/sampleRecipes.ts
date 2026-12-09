import { generateLocalId, type Recipe } from "./recipeTypes";

function stepId() {
  return generateLocalId("step");
}

function ingredientId() {
  return generateLocalId("ingredient");
}

const now = new Date().toISOString();

export const sampleRecipes: Recipe[] = [
  {
    id: "recipe_sample_pasta",
    title: "Weeknight Tomato & Basil Pasta",
    sourceUrl: null,
    servings: "4",
    laneCount: 2,
    isFavourite: true,
    ingredients: [
      { id: ingredientId(), name: "Dried spaghetti", quantity: "350", unit: "g" },
      { id: ingredientId(), name: "Olive oil", quantity: "3", unit: "tbsp" },
      { id: ingredientId(), name: "Garlic cloves, sliced", quantity: "3", unit: "" },
      { id: ingredientId(), name: "Tinned chopped tomatoes", quantity: "2", unit: "cans" },
      { id: ingredientId(), name: "Fresh basil, torn", quantity: "1", unit: "handful" },
      { id: ingredientId(), name: "Parmesan, grated", quantity: "40", unit: "g" },
      { id: ingredientId(), name: "Salt", quantity: "1", unit: "tsp" },
    ],
    steps: [
      {
        id: stepId(),
        lane: 0,
        startMinutes: 0,
        durationMinutes: 8,
        title: "Boil a pan of water",
        instructions: "Get a large pan of salted water and bring it to a rolling boil.",
      },
      {
        id: stepId(),
        lane: 1,
        startMinutes: 0,
        durationMinutes: 6,
        title: "Start the sauce base",
        instructions: "Warm the olive oil in a separate pan over medium heat and soften the garlic slices, about a minute, without browning.",
      },
      {
        id: stepId(),
        lane: 0,
        startMinutes: 8,
        durationMinutes: 10,
        title: "Cook the spaghetti",
        instructions: "Add the spaghetti to the boiling water and cook until just al dente.",
      },
      {
        id: stepId(),
        lane: 1,
        startMinutes: 6,
        durationMinutes: 12,
        title: "Simmer the tomato sauce",
        instructions: "Pour in the chopped tomatoes, season, and simmer gently, stirring occasionally, until thickened.",
      },
      {
        id: stepId(),
        lane: 0,
        startMinutes: 18,
        durationMinutes: 4,
        title: "Combine and finish",
        instructions: "Drain the pasta, toss through the sauce, and stir in the torn basil and most of the parmesan.",
      },
      {
        id: stepId(),
        lane: 1,
        startMinutes: 18,
        durationMinutes: 3,
        title: "Plate up",
        instructions: "Serve in warm bowls topped with the remaining parmesan and a drizzle of olive oil.",
      },
    ],
    createdAt: now,
    updatedAt: now,
  },
  {
    id: "recipe_sample_curry",
    title: "Weekend Coconut Chickpea Curry",
    sourceUrl: null,
    servings: "4",
    laneCount: 2,
    isFavourite: false,
    ingredients: [
      { id: ingredientId(), name: "Onion, diced", quantity: "1", unit: "" },
      { id: ingredientId(), name: "Garlic cloves, minced", quantity: "3", unit: "" },
      { id: ingredientId(), name: "Fresh ginger, grated", quantity: "1", unit: "tbsp" },
      { id: ingredientId(), name: "Curry powder", quantity: "2", unit: "tbsp" },
      { id: ingredientId(), name: "Chickpeas, drained", quantity: "2", unit: "cans" },
      { id: ingredientId(), name: "Coconut milk", quantity: "400", unit: "ml" },
      { id: ingredientId(), name: "Basmati rice", quantity: "300", unit: "g" },
      { id: ingredientId(), name: "Fresh coriander", quantity: "1", unit: "handful" },
    ],
    steps: [
      {
        id: stepId(),
        lane: 0,
        startMinutes: 0,
        durationMinutes: 5,
        title: "Soften the aromatics",
        instructions: "Heat oil in a large pot and cook the onion until translucent, then add garlic and ginger for a minute more.",
      },
      {
        id: stepId(),
        lane: 1,
        startMinutes: 0,
        durationMinutes: 20,
        title: "Cook the rice",
        instructions: "Rinse the basmati rice and cook according to packet instructions, then keep warm.",
      },
      {
        id: stepId(),
        lane: 0,
        startMinutes: 5,
        durationMinutes: 2,
        title: "Bloom the spices",
        instructions: "Stir in the curry powder and cook for a minute until fragrant.",
      },
      {
        id: stepId(),
        lane: 0,
        startMinutes: 7,
        durationMinutes: 18,
        title: "Simmer the curry",
        instructions: "Add the chickpeas and coconut milk, bring to a gentle simmer, and cook uncovered until thickened.",
      },
      {
        id: stepId(),
        lane: 1,
        startMinutes: 20,
        durationMinutes: 5,
        title: "Finish and serve",
        instructions: "Taste the curry for seasoning, scatter with fresh coriander, and serve over the rice.",
      },
    ],
    createdAt: now,
    updatedAt: now,
  },
];
