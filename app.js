
import { auth, db } from "./firebase.js";
import { reels } from "./reels.js";

import {
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";

import {
    doc, getDoc, setDoc, collection,
    addDoc, getDocs, serverTimestamp,
    writeBatch
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

// CONTENT DATASET

const topics = [
    ["Travel", "photo-1464822759023-fed622ff2c3b",
        "Somewhere beyond the ordinary", "Take the scenic route"],
    ["Technology", "photo-1518770660439-4636190af475",
        "The future is being built today", "Ideas shaping tomorrow"],
    ["Lifestyle", "photo-1494438639946-1ebd1d20bf85",
        "The art of slowing down", "Making space for what matters"],
    ["Sports", "photo-1534438327276-14e5300c3a48",
        "Discipline over motivation", "Beyond the scoreboard"],
    ["Art", "photo-1513364776144-60967b0f800f",
        "Finding beauty in ordinary things", "A different perspective"],
    ["Nature", "photo-1470071459604-3b5ec3a7fe05",
        "A little closer to nature", "The quiet beauty of our planet"],
    ["Education", "photo-1507842217343-583bb7270b66",
        "Stay curious", "Learning without limits"],
    ["Gaming", "photo-1542751371-adc38448a05e",
        "Beyond the virtual world", "The art of game design"],
    ["Fashion", "photo-1483985988355-763728e1935b",
        "Style beyond trends", "A timeless wardrobe"],
    ["Food", "photo-1504674900247-0877df9cc836",
        "A taste of somewhere new", "Good food, good moments"],
    ["Music", "photo-1511379938547-c1f69419868d",
        "The sound of everyday life", "Behind the melody"],
    ["Photography", "photo-1516035069371-29a1b244cc32",
        "Life through a different lens", "Capturing fleeting moments"],
    ["Business", "photo-1486406146926-c627a92ad1ab",
        "Ideas that become reality", "Building something meaningful"],
    ["Fitness", "photo-1517836357463-d25dfeac3438",
        "Stronger every day", "Small habits, big changes"],
    ["Science", "photo-1532094349884-543bc11b234d",
        "The science of discovery", "Questions worth exploring"],
    ["Movies", "photo-1489599849927-2ee91cede3ba",
        "Stories that stay with us", "Behind the silver screen"],
    ["Books", "photo-1495446815901-a7297e633e8d",
        "One more chapter", "A world between the pages"],
    ["Architecture", "photo-1487958449943-2429e8be8625",
        "Spaces that inspire", "The beauty of thoughtful design"],
    ["Animals", "photo-1543466835-00a7907e9de1",
        "Our extraordinary companions", "Life in the animal kingdom"],
    ["Wellness", "photo-1544367567-0f2fcb009e0b",
        "A moment for yourself", "Finding your balance"]
];

const categories = topics.map(t => t[0]);

const imageURL = id =>
    `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1000&q=80`;

const seedPosts = topics.flatMap((topic, i) =>
    [0, 1].map(j => ({
        id: `sample-${i}-${j}`,
        author: `${topic[0]} Journal`,
        category: topic[0],
        title: topic[j + 2],
        body: `Discover new perspectives, ideas and inspiration from the world of ${topic[0].toLowerCase()}.`,
        image: imageURL(topic[1]),
        likes: 80 + ((i * 37 + j * 19) % 400),
        trend: 30 + ((i * 13 + j * 7) % 70),
        age: 1 + ((i + j) % 18)
    }))
);


// APPLICATION STATE

const $ = id => document.getElementById(id);

let user = null;
let profile = null;
let cloudPosts = [];
let page = "home";
let filter = "All";
let query = "";
let trends = {};
let saving = false;

const openComments = new Set();
const watched = new Set();

function allPosts() {
    return [...cloudPosts, ...seedPosts];
}

function allContent() {
    return [...allPosts(), ...reels];
}

function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[c]);
}

function safeURL(value) {
    try {
        const url = new URL(value);
        return ["https:", "http:"].includes(url.protocol)
            ? esc(url.href) : "";
    } catch {
        return "";
    }
}

function icons() {
    if (window.lucide) window.lucide.createIcons();
}

function notify(message) {
    $("toast").textContent = message;
    $("toast").style.display = "block";

    clearTimeout(window.toastTimer);

    window.toastTimer = setTimeout(() => {
        $("toast").style.display = "none";
    }, 3000);
}

// FIREBASE CONNECTION

onAuthStateChanged(auth, async currentUser => {

    if (!currentUser) {
        location.replace("index.html");
        return;
    }

    user = currentUser;

    try {
        const snapshot = await getDoc(
            doc(db, "users", user.uid)
        );

        if (!snapshot.exists() ||
            !snapshot.data().onboardingComplete) {

            location.replace("interests.html");
            return;
        }

        profile = {
            interests: [],
            categoryScores: {},
            liked: [],
            saved: [],
            hidden: [],
            comments: {},
            interactions: 0,
            watched: [],
            ...snapshot.data()
        };

        trends = profile.trendSimulation || {};

        profile.watched.forEach(id => watched.add(id));

        $("userName").textContent =
            profile.name || user.displayName || "Member";

        $("userAvatar").textContent =
            $("userName").textContent[0].toUpperCase();

        await loadPosts();

        $("status").textContent = "";

        render();

    } catch (error) {
        console.error(error);

        $("status").textContent =
            "Unable to load feed: " + error.message;
    }
});

async function loadPosts() {

    const snapshot = await getDocs(
        collection(db, "posts")
    );

    cloudPosts = snapshot.docs.map(item => ({
        ...item.data(),
        id: item.id
    }));
}

// ADAPTIVE RECOMMENDATION ENGINE

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

function behavior(category) {
    return clamp(
        profile.categoryScores[category] || 0,
        -80, 100
    );
}

function trendScore(post) {
    return clamp(
        trends[post.category] ?? post.trend ?? 50,
        0, 100
    );
}

function calculateScore(post) {

    // Initial interest selection is only a starting signal.
    const explicitInterest =
        profile.interests.includes(post.category) ? 30 : 0;

    // Learned behavior can outweigh initial interests.
    const learnedInterest = behavior(post.category);

    // Freshness of content.
    const age = post.createdAt?.toMillis
        ? (Date.now() - post.createdAt.toMillis()) / 3600000
        : post.age ?? 0;

    const freshness =
        15 * Math.exp(-Math.max(0, age) / 48);

    // Trending signal.
    const popularity = trendScore(post) * 0.15;

    // Introduce unfamiliar categories.
    const exploration =
        explicitInterest === 0 && learnedInterest === 0
            ? 10 : 0;

    return explicitInterest +
        learnedInterest +
        freshness +
        popularity +
        exploration;
}

function rank(items) {

    const pool = items
        .filter(p => !profile.hidden.includes(p.id))
        .map(p => ({
            ...p,
            score: calculateScore(p)
        }));

    const result = [];
    const seen = {};

    while (pool.length) {

        const position = result.length;

        const adjusted = post => {

            const repetition =
                (seen[post.category] || 0) * 18;

            const recent = result.slice(-2);

            const consecutive =
                recent.length === 2 &&
                recent.every(p =>
                    p.category === post.category
                ) ? 60 : 0;

            return post.score - repetition - consecutive;
        };

        pool.sort((a, b) => adjusted(b) - adjusted(a));

        let index = 0;

        // Reserve discovery slots for unfamiliar categories.
        if (position % 5 === 4) {

            const discoveryIndex = pool.findIndex(p =>
                !profile.interests.includes(p.category) &&
                behavior(p.category) <= 0 &&
                behavior(p.category) > -20
            );

            if (discoveryIndex >= 0) {
                index = discoveryIndex;
            }
        }

        const next = pool.splice(index, 1)[0];

        next.finalScore = adjusted(next);

        result.push(next);

        seen[next.category] =
            (seen[next.category] || 0) + 1;
    }

    return result;
}

function explanation(post) {

    if (behavior(post.category) >= 15) {
        return "Recommended because of your recent activity";
    }

    if (profile.interests.includes(post.category)) {
        return "Matches your selected interests";
    }

    if (trendScore(post) >= 80) {
        return "Popular in this topic";
    }

    return "Exploring new interests for you";
}

// SAVE REAL USER INTERACTIONS

async function updateActivity(post, action, weight, mutate) {

    if (!profile || saving) return false;

    saving = true;

    const previous = structuredClone(profile);

    try {

        if (mutate) mutate();

        profile.categoryScores[post.category] = clamp(
            (profile.categoryScores[post.category] || 0) + weight,
            -80, 100
        );

        profile.interactions++;

        const batch = writeBatch(db);

        batch.set(
            doc(db, "users", user.uid),
            {
                categoryScores: profile.categoryScores,
                liked: profile.liked,
                saved: profile.saved,
                hidden: profile.hidden,
                comments: profile.comments,
                watched: profile.watched,
                interactions: profile.interactions,
                updatedAt: serverTimestamp()
            },
            { merge: true }
        );

        const activityRef = doc(
            collection(db, "users", user.uid, "activity")
        );

        batch.set(activityRef, {
            postId: post.id,
            category: post.category,
            action,
            weight,
            createdAt: serverTimestamp()
        });

        await batch.commit();

        if (action === "reel_watch") {
    renderInsights();
} else {
    render();
}

        return true;

    } catch (error) {

        profile = previous;

        notify("Could not save activity: " + error.message);

        render();

        return false;

    } finally {
        saving = false;
    }
}

async function interact(id, action) {

    const post = allContent().find(p => p.id === id);

    if (!post || saving) return;

    if (action === "like") {

        const exists = profile.liked.includes(id);

        const success = await updateActivity(
            post,
            exists ? "unlike" : "like",
            exists ? -12 : 12,
            () => {
                profile.liked = exists
                    ? profile.liked.filter(x => x !== id)
                    : [...profile.liked, id];
            }
        );

        if (success) {
            notify("Your feed has adapted to your activity");
        }
    }

    if (action === "save") {

        const exists = profile.saved.includes(id);

        const success = await updateActivity(
            post,
            exists ? "unsave" : "save",
            exists ? -18 : 18,
            () => {
                profile.saved = exists
                    ? profile.saved.filter(x => x !== id)
                    : [...profile.saved, id];
            }
        );

        if (success) {
            notify(exists ? "Removed from saved" : "Saved. Interest updated.");
        }
    }

    if (action === "hide") {

        if (profile.hidden.includes(id)) return;

        const success = await updateActivity(
            post, "not_interested", -30,
            () => profile.hidden.push(id)
        );

        if (success) {
            notify("You'll see less content like this");
        }
    }
}

// COMMENT, SHARE AND WATCH SIGNALS

async function commentOn(id, text) {

    const post = allContent().find(p => p.id === id);

    if (!post || !text.trim()) return;

    await updateActivity(post, "comment", 6, () => {

        profile.comments[id] =
            profile.comments[id] || [];

        profile.comments[id].push(
            text.trim().slice(0, 300)
        );
    });
}

async function sharePost(id) {

    const post = allContent().find(p => p.id === id);

    if (!post) return;

    const url = new URL("feed.html", location.href);

    url.searchParams.set("post", id);

    try {

        await navigator.clipboard.writeText(url.href);

        notify("Post link copied");

        await updateActivity(post, "share", 10);

    } catch {
        window.prompt("Copy this link:", url.href);
    }
}

function bindVideos() {

    if (window.reelObserver) {
        window.reelObserver.disconnect();
    }

    window.reelObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            const video = entry.target;

            if (entry.isIntersecting) {
                document.querySelectorAll("video").forEach(other => {
                    if (other !== video) other.pause();
                });

                video.play().catch(() => {});
            } else {
                video.pause();
            }
        });
    }, { threshold: 0.65 });

    document.querySelectorAll("video[data-id]").forEach(video => {
        window.reelObserver.observe(video);
    });


    document.querySelectorAll("video[data-id]").forEach(video => {

        let lastTime = 0;
        let totalWatched = 0;

        video.addEventListener("seeking", () => {
            lastTime = video.currentTime;
        });

        video.addEventListener("timeupdate", async () => {

            const delta = video.currentTime - lastTime;

            lastTime = video.currentTime;

            if (delta > 0 && delta < 2 && !video.seeking) {
                totalWatched += delta;
            }

            const id = video.dataset.id;

            if (
                totalWatched >= 5 &&
                !watched.has(id) &&
                !saving
            ) {

                const post = reels.find(p => p.id === id);

                if (!post) return;

                watched.add(id);

                const success = await updateActivity(
                    post, "reel_watch", 8,
                    () => profile.watched.push(id)
                );

                if (!success) watched.delete(id);
            }
        });

    });
}

// TRENDING AND PREFERENCES

async function changeTrends() {

    if (saving) return;

    saving = true;

    try {

        const next = {};

        categories.forEach(c => {
            next[c] = 20 + Math.floor(Math.random() * 81);
        });

        await setDoc(
            doc(db, "users", user.uid),
            { trendSimulation: next },
            { merge: true }
        );

        trends = next;

        render();

        notify("Simulated trends updated. Feed re-ranked.");

    } catch (error) {
        notify(error.message);
    } finally {
        saving = false;
    }
}

async function toggleInterest(category) {

    if (saving) return;

    saving = true;

    const next = profile.interests.includes(category)
        ? profile.interests.filter(c => c !== category)
        : [...profile.interests, category];

    try {

        await setDoc(
            doc(db, "users", user.uid),
            { interests: next },
            { merge: true }
        );

        profile.interests = next;

        render();

    } catch (error) {
        notify(error.message);
    } finally {
        saving = false;
    }
}

// UI RENDERING

function actionButtons(post) {

    const id = esc(post.id);

    const liked = profile.liked.includes(post.id);
    const saved = profile.saved.includes(post.id);

    return `
        <div class="actions">

            <button data-action="like" data-id="${id}"
                class="${liked ? "liked" : ""}">
                <i data-lucide="heart"></i>
                ${(post.likes || 0) + Number(liked)}
            </button>

            <button data-action="comments" data-id="${id}">
                <i data-lucide="message-circle"></i>
                ${(profile.comments[post.id] || []).length}
            </button>

            <button data-action="share" data-id="${id}">
                <i data-lucide="send"></i>
            </button>

            <button data-action="save" data-id="${id}"
                class="${saved ? "bookmarked" : ""}">
                <i data-lucide="bookmark"></i>
            </button>

            <button data-action="hide" data-id="${id}">
                <i data-lucide="eye-off"></i>
                Not interested
            </button>

        </div>

        ${openComments.has(post.id) ? `
            <div class="comments">

                ${(profile.comments[post.id] || []).map(c =>
                    `<div class="comment"><strong>You:</strong> ${esc(c)}</div>`
                ).join("")}

                <form class="comment-form" data-id="${id}">
                    <input placeholder="Write a comment..." required maxlength="300">
                    <button class="primary">Post</button>
                </form>

            </div>
        ` : ""}
    `;
}

function postCard(post) {

    return `
        <article class="post" id="post-${esc(post.id)}">

            <div class="post-header">

                <div class="avatar">
                    ${esc((post.author || "U")[0])}
                </div>

                <div>
                    <strong>${esc(post.author)}</strong>
                    <small>${post.createdAt ? "Community post" : "Editorial sample"}</small>
                </div>

                <span class="category">${esc(post.category)}</span>

            </div>

            ${safeURL(post.image) ? `
                <img class="post-image"
                    loading="lazy"
                    src="${safeURL(post.image)}"
                    alt="${esc(post.title)}"
                    onerror="this.style.display='none'">
            ` : ""}

            <div class="post-body">

                <h2>${esc(post.title)}</h2>
                <p>${esc(post.body)}</p>

                <div class="reason">
                    ${explanation(post)}
                    · Score ${Math.round(calculateScore(post))}
                </div>

            </div>

            ${actionButtons(post)}

        </article>
    `;
}

function reelCard(post) {
    return `
        <article class="reel" id="post-${esc(post.id)}">

            <video
                data-id="${esc(post.id)}"
                src="${safeURL(post.video)}"
                playsinline
                muted
                loop
                controls
                preload="auto">
            </video>

            <div class="reel-top">
                <span>REELS</span>
                <span>${esc(post.category)}</span>
            </div>

            <button class="sound-toggle"
                onclick="
                    const video = this.parentElement.querySelector('video');
                    video.muted = !video.muted;
                    this.textContent = video.muted ? '🔇' : '🔊';
                ">
                🔇
            </button>

            <div class="reel-overlay">

                <strong>@${esc(post.author.replaceAll(' ', '').toLowerCase())}</strong>

                <h2>${esc(post.title)}</h2>

                <p>${esc(post.body)}</p>

                <div class="audio-label">
                    ♫ Original audio
                </div>

                <div class="reel-reason">
                    ${explanation(post)}
                </div>

                ${actionButtons(post)}

            </div>

        </article>
    `;
}


function renderInsights() {

    const values = categories.map(category => ({
        category,
        score: Math.max(
            0,
            (profile.interests.includes(category) ? 30 : 0)
            + behavior(category)
        )
    })).sort((a, b) => b.score - a.score);

    $("interestStats").innerHTML =
        values.slice(0, 5).map(item => `

            <div class="stat-label">
                <span>${item.category}</span>
                <span>${item.score} pts</span>
            </div>

            <div class="track">
                <span style="width:${item.score / 130 * 100}%"></span>
            </div>

        `).join("");

    $("activityCount").textContent =
        `${profile.interactions} learning signals recorded`;

    const trending = categories.map(category => ({
        category,
        score: Math.max(
            ...allContent()
                .filter(p => p.category === category)
                .map(trendScore)
        )
    })).sort((a, b) => b.score - a.score);

    $("trendingList").innerHTML =
        trending.slice(0, 5).map((item, i) => `

            <button class="trend-item" data-topic="${item.category}">

                <span class="trend-number">0${i + 1}</span>

                <div>
                    <strong>#${item.category}</strong>
                    <small>Trend score ${item.score}/100</small>
                </div>

            </button>

        `).join("");
}

function render() {

    if (!profile) return;

    const titles = {
        home: "For you.",
        explore: "Explore.",
        reels: "Reels.",
        saved: "Your collection.",
        profile: "Your profile.",
        preferences: "Your algorithm."
    };

    $("pageTitle").textContent = titles[page];

    document.querySelectorAll("[data-page]").forEach(button => {
        button.classList.toggle(
            "active", button.dataset.page === page
        );
    });

    $("welcome").hidden = page !== "home";
    $("stories").hidden = page !== "home";

    $("stories").innerHTML = rank(seedPosts)
        .slice(0, 8).map(post => `
            <button class="story" data-story="${post.id}">
                <img src="${safeURL(post.image)}" alt="${esc(post.category)}">
                <span>${esc(post.category)}</span>
            </button>
        `).join("");

    $("filters").innerHTML =
        ["home", "explore", "reels"].includes(page)
        ? ["All", ...categories].map(category => `

            <button class="chip ${filter === category ? "active" : ""}"
                data-filter="${category}">
                ${category === "All" ? "For you" : category}
            </button>

        `).join("") : "";

    if (page === "preferences") {

        $("content").innerHTML = `
            <div class="panel">
                <h2>Shape your experience.</h2>
                <p>Your selected interests are starting signals. Learned interests update through your activity.</p>

                <div class="topic-grid">
                    ${categories.map(c => `
                        <button
                            class="topic ${profile.interests.includes(c) ? "selected" : ""}"
                            data-interest="${c}">
                            ${c}
                            <small>Learned score: ${behavior(c)}</small>
                        </button>
                    `).join("")}
                </div>
            </div>

            <div class="panel">
                <h2>Inside your recommendation engine</h2>
                <p>Explicit interests + learned behavior + freshness + trends + exploration − repetition penalties.</p>
                <p>Every fifth position attempts to introduce a new category.</p>
                <p>Learning signals recorded: ${profile.interactions}</p>
                <button class="outline" id="resetEngine">Reset learned interests</button>
            </div>
        `;

    } else {

        let items = allPosts();
        let intro = "";

        if (page === "reels") items = reels;

        if (page === "saved") {
            items = allContent().filter(p =>
                profile.saved.includes(p.id)
            );
        }

        if (page === "profile") {

            items = cloudPosts.filter(p =>
                p.userId === user.uid
            );

            intro = `
                <div class="panel">
                    <div class="avatar">${esc($("userAvatar").textContent)}</div>
                    <h2>${esc(profile.name || "Member")}</h2>
                    <p>${esc(user.email)}</p>
                    <p>${items.length} posts · ${profile.saved.length} saved · ${profile.interactions} interactions</p>
                    <button class="outline" id="profileLogout">Sign out</button>
                </div>
            `;
        }

        if (filter !== "All") {
            items = items.filter(p =>
                p.category === filter
            );
        }

        if (query) {
            items = items.filter(p =>
                `${p.title} ${p.category} ${p.author} ${p.body}`
                    .toLowerCase().includes(query)
            );
        }

       
if (page === "home" || page === "reels") {
    items = rank(items);

    if (page === "reels") {
        items = items.slice(0, 10);
    }
}


        if (page === "explore") {
            items = items
                .filter(p => !profile.hidden.includes(p.id))
                .sort((a, b) => trendScore(b) - trendScore(a));
        }

        $("content").innerHTML = intro + (
            items.length
                ? items.map(p =>
                    p.video ? reelCard(p) : postCard(p)
                ).join("")
                : `<div class="panel">
                    <h2>Nothing here yet.</h2>
                    <p>Explore more topics and discover new content.</p>
                   </div>`
        );
    }

    renderInsights();
    bindVideos();
    icons();
}

function navigate(next) {

    page = next;
    filter = "All";
    query = "";

    $("searchInput").value = "";

    render();

    window.scrollTo(0, 0);
}

// EVENT HANDLERS

document.addEventListener("click", async event => {

    const button = event.target.closest("button");

    if (!button || !profile) return;

    const data = button.dataset;

    if (data.page) navigate(data.page);

    if (data.filter) {
        filter = data.filter;
        render();
    }

    if (data.interest) {
        await toggleInterest(data.interest);
    }

    if (data.topic) {
        navigate("explore");
        filter = data.topic;
        render();
    }

    if (data.action === "comments") {

        if (openComments.has(data.id)) {
            openComments.delete(data.id);
        } else {
            openComments.add(data.id);
        }

        render();

    } else if (data.action === "share") {

        await sharePost(data.id);

    } else if (data.action) {

        await interact(data.id, data.action);
    }

    if (data.story) {

        const post = allPosts().find(p =>
            p.id === data.story
        );

        if (!post) return;

        $("storyContent").innerHTML = `
            <img src="${safeURL(post.image)}" alt="${esc(post.title)}">
            <h2>${esc(post.title)}</h2>
            <p>${esc(post.category)}</p>
            <button class="primary" data-action="like"
                data-id="${esc(post.id)}">Like story</button>
        `;

        $("storyDialog").showModal();
    }

    if (button.id === "profileLogout") {
        await signOut(auth);
    }

    if (button.id === "resetEngine" && !saving) {

        if (!confirm("Reset learned category scores?")) return;

        saving = true;

        try {

            await setDoc(
                doc(db, "users", user.uid),
                { categoryScores: {} },
                { merge: true }
            );

            profile.categoryScores = {};

            render();

            notify("Learned interests reset");

        } catch (error) {
            notify(error.message);
        } finally {
            saving = false;
        }
    }
});

document.addEventListener("submit", async event => {

    if (!event.target.matches(".comment-form")) return;

    event.preventDefault();

    await commentOn(
        event.target.dataset.id,
        event.target.querySelector("input").value
    );
});

$("searchInput").addEventListener("input", event => {

    page = "explore";
    filter = "All";
    query = event.target.value.toLowerCase().trim();

    render();
});

$("simulateBtn").onclick = changeTrends;

$("logoutBtn").onclick = async () => {
    await signOut(auth);
};

$("createBtn").onclick = () => {

    if (!profile) return;

    $("postCategory").innerHTML = categories.map(c =>
        `<option>${c}</option>`
    ).join("");

    $("composer").showModal();
};

$("closeComposer").onclick = () => {
    $("composer").close();
};

$("closeStory").onclick = () => {
    $("storyDialog").close();
};

// REAL CLOUD POST CREATION

$("postForm").addEventListener("submit", async event => {

    event.preventDefault();

    if (!user || saving) return;

    const title = $("postTitle").value.trim();
    const body = $("postBody").value.trim();

    if (!title || !body) return;

    saving = true;

    try {

        await addDoc(collection(db, "posts"), {
            userId: user.uid,
            author: profile.name || "FeedWise Member",
            title,
            body,
            category: $("postCategory").value,
            image: $("postImage").value,
            likes: 0,
            trend: 50,
            createdAt: serverTimestamp()
        });

        $("composer").close();

        event.target.reset();

        await loadPosts();

        navigate("profile");

        notify("Post published to Firebase");

    } catch (error) {
        notify(error.message);
    } finally {
        saving = false;
    }
});

// SHARED POST SUPPORT

let sharedOpened = false;

const sharedTimer = setInterval(() => {

    if (!profile || sharedOpened) return;

    sharedOpened = true;

    clearInterval(sharedTimer);

    const id = new URLSearchParams(location.search).get("post");

    if (!id) return;

    const post = allContent().find(p => p.id === id);

    if (post) {

        navigate(post.video ? "reels" : "explore");

        document.getElementById(`post-${id}`)
            ?.scrollIntoView({ behavior: "smooth" });
    }

}, 500);
