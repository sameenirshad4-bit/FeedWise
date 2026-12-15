# FeedWise — Your World, Curated.

**An Adaptive Social Media Recommendation Platform**

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Firebase](https://img.shields.io/badge/Firebase-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)
![Netlify](https://img.shields.io/badge/Netlify-00C7B7?style=for-the-badge&logo=netlify&logoColor=white)

## Live Demo

[Launch FeedWise](https://tubular-crepe-e6998b.netlify.app/)

## Project Overview

FeedWise is an adaptive social media platform designed to deliver personalised content based on individual interests, user interactions, and changing content trends.

Unlike static social media feeds, FeedWise uses a dynamic, rule-based recommendation engine that continuously adjusts content rankings according to user behaviour while maintaining content diversity and encouraging discovery.

## Problem Statement

Traditional social media feeds can overwhelm users with irrelevant, repetitive, or generic content. FeedWise addresses this problem by creating a personalised and transparent content discovery experience that adapts to evolving user preferences.

## Key Features

- Secure user registration and authentication.
- Personalised onboarding with 20 interest categories.
- Dynamic content recommendation and feed re-ranking.
- Behaviour-based preference learning.
- Like, comment, share, and save functionality.
- Not Interested feedback mechanism.
- Trending content simulation.
- Content diversity and discovery.
- Personalised user profiles.
- Transparent recommendation explanations.
- My Algorithm dashboard for visualising user interests.
- Experimental Instagram-inspired Reels interface.
- Persistent user preferences using Firebase Firestore.
- Responsive and modern user interface.

## Recommendation Algorithm

FeedWise combines explicit user preferences with implicit behavioural signals to calculate content relevance.

The recommendation engine considers:

- Selected interests.
- Previous user interactions.
- Content freshness.
- Trending scores.
- Exploration opportunities.
- Content diversity.

### Behavioural Learning

| User interaction | Preference score adjustment |
|---|---:|
| Like | +12 |
| Unlike | -12 |
| Save | +18 |
| Unsave | -18 |
| Comment | +6 |
| Share | +10 |
| Reel watch signal | +8 |
| Not Interested | -30 |

The system updates category preference scores based on these interactions and uses the updated scores during subsequent feed ranking.

### Recommendation Workflow

1. User creates an account.
2. User selects preferred interest categories.
3. The recommendation engine calculates content relevance.
4. Content is ranked and displayed.
5. User interactions generate learning signals.
6. Preference scores are updated and stored in Firebase.
7. The feed adapts to updated preferences.
8. Diversity and exploration rules encourage content discovery.

## System Architecture

User Interface → User Interaction Tracking → Preference Scoring → Recommendation Engine → Feed Re-ranking

Firebase Authentication manages user identity, while Cloud Firestore stores user preferences and behavioural activity.

## Technology Stack

| Technology | Purpose |
|---|---|
| HTML5 | Website structure |
| CSS3 | Responsive design and styling |
| JavaScript ES6 | Application logic and recommendation engine |
| Firebase Authentication | User registration and login |
| Cloud Firestore | Persistent user data and activity tracking |
| Netlify | Website hosting and deployment |
| GitHub | Source code management |

## Project Structure

    FeedWise/
    ├── index.html
    ├── interests.html
    ├── feed.html
    ├── auth.css
    ├── style.css
    ├── firebase.js
    ├── auth.js
    ├
