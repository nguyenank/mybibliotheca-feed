import Fetch from "@11ty/eleventy-fetch";
import "dotenv/config";
import userPrefixes from "./userPrefixes.json" with { type: "json" };

export default async function () {
    let data = [];

    // vary limit so we don't reuse the cached results
    let limitOffset = 0;
    for (const userPrefix of userPrefixes) {
        const userData = {
            name: process.env[userPrefix + "NAME"],
            username: process.env[userPrefix + "USERNAME"],
            authToken: process.env[userPrefix + "AUTH_TOKEN"],
            limit: 100 - limitOffset
        };
        limitOffset += 1;
        const logData = await importUserData(userData);
        data = [...data, ...logData];
    }

    return data.toSorted((x, y) => y.parsedDate - x.parsedDate);
}

async function importUserData(userData) {
    const settings = {
        duration: "1d",
        type: "json",
        fetchOptions: {
            headers: {
                Authorization: `Bearer ${userData.authToken}`
            }
        }
    };

    const sessionsUrl = `https://mybibliotheca.org/api/v1/reading-sessions?limit=${userData.limit}`;
    const sessionsData = await Fetch(sessionsUrl, settings);
    const sortedData = sortByDate(sessionsData.data);
    const progressTaggedData = tagProgress(sortedData);

    const bookIds = new Set(progressTaggedData.map((x) => x.book_id));
    const authorsMap = await fetchAuthorData(bookIds, settings);

    return progressTaggedData.map((x) => ({
        ...x,
        author: authorsMap[x.book_id],
        name: userData.name,
        username: userData.username
    }));
}

function sortByDate(sessionsData) {
    let parsedDateData = sessionsData.map((x) => ({
        ...x,
        parsedDate: new Date(x.date).valueOf()
    }));
    const currentTime = Date.now();
    const dayMilliseconds = 1000 * 60 * 60 * 24;
    const cutOffTime = currentTime.valueOf() - 60 * dayMilliseconds;
    return parsedDateData
        .filter((x) => x.parsedDate > cutOffTime)
        .toSorted((x, y) => y.parsedDate - x.parsedDate);
}

function tagProgress(data) {
    let progressMap = {};
    const oldToNewSortedData = data.toSorted((x, y) => {
        const a = x.parsedDate - y.parsedDate;
        return a != 0 ? a : x.progress_percent - y.progress_percent;
    });
    let newData = [];
    for (const session of oldToNewSortedData) {
        const oldValue =
            session.book_id in progressMap ? progressMap[session.book_id] : 0;
        progressMap[session.book_id] = session.progress_percent;
        newData = [{ ...session, old_progress_percent: oldValue }, ...newData];
    }
    return newData;
}

async function fetchAuthorData(bookIds, settings) {
    let authorMap = {};
    for (const id of bookIds) {
        const authorData = await fetchAuthor(id, settings);
        authorMap = { ...authorMap, ...authorData };
    }
    return authorMap;
}

async function fetchAuthor(bookId, settings) {
    const bookUrl = `https://mybibliotheca.org/api/v1/books/${bookId}`;
    const bookData = await Fetch(bookUrl, settings);
    return { [bookId]: bookData.data.author };
}
