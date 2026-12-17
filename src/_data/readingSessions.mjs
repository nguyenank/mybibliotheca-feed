import Fetch from "@11ty/eleventy-fetch";

export default async function () {
    let limit = 10;
    let url = `https://mybibliotheca.org/api/v1/reading-sessions?limit=${limit}`;

    let json = await Fetch(url, {
        duration: "1d",
        type: "json",
        fetchOptions: {
            headers: {
                Authorization: ""
            }
        }
    });

    return json.data;
}
