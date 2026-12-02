const API_URL =
    "https://script.google.com/macros/s/AKfycbw2ZD076q8dY8RBVC4a3Bhg-8DDYRwqggLP2ph20bwgzkLLN3M9TWoxiIJCuvbx1AZw/exec";

export async function getEquipment() {

    try {

        const response = await fetch(API_URL, {
            method: "GET",
            redirect: "follow",
            cache: "no-store"
        });

        // Check HTTP response
        if (!response.ok) {

            throw new Error(
                `HTTP Error: ${response.status}`
            );

        }

        // Convert response into JSON
        const result = await response.json();

        // Validate API response
        if (
            result.success !== true ||
            !Array.isArray(result.data)
        ) {

            throw new Error(
                "Invalid API response format."
            );

        }

        // Return equipment records
        return result.data;

    } catch (error) {

        console.error(
            "FFU API Connection Error:",
            error
        );

        throw error;

    }

}
