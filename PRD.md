# Product Requirements Document (PRD): AI Voice Diary

## Executive Summary

AI Voice Diary is a mobile and web application that allows users to record their daily experiences through voice, which is then transcribed, formatted, and summarized by AI into beautiful diary entries. The app features a monthly mood timeline and includes shareable content for social media to encourage daily usage and virality.

## Product Overview

**Vision:** To make journaling effortless and insightful through AI-powered voice processing, creating a daily habit with high retention.

**Mission:** Provide users with an intuitive way to capture their days, gain self-awareness through AI insights, and share meaningful moments.

**Key Value Propositions:**

- Effortless voice-to-text journaling
- AI-enhanced formatting and summarization
- Mood tracking and visualization
- Shareable content for social engagement
- Cross-platform availability (iOS, Android, Web)

## Target Audience

- **Primary:** Young adults (18-35) seeking self-improvement and mindfulness
- **Secondary:** Professionals wanting quick daily reflections, students tracking personal growth
- **Tertiary:** Anyone interested in journaling but finds writing time-consuming

## Features and Functionality

### Core Features

1. **Voice Recording**
   - Hold-to-record button with visual waveform feedback
   - Real-time audio level visualization
   - Automatic noise reduction and audio optimization

2. **AI Processing**
   - Speech-to-text transcription using advanced AI models
   - Intelligent formatting of diary entries
   - Automatic summarization with key insights
   - Mood analysis from voice tone and content

3. **Diary Management**
   - View formatted diary entries
   - Edit and refine AI-generated content
   - Search and filter entries by date, mood, or keywords
   - Export entries in various formats (PDF, text)

4. **Mood Timeline**
   - Monthly calendar view with mood indicators
   - Interactive timeline showing mood trends
   - Mood prediction and insights

5. **Social Sharing**
   - Generate shareable summaries for Instagram Stories
   - Customizable templates for social media
   - Privacy controls for shared content

6. **User Account Management**
   - Secure user authentication
   - Data synchronization across devices
   - Account settings and preferences

### Technical Features

- **Token-Based Authentication:** Secure JWT token system for user sessions
- **Offline Support:** Local storage for offline recording and sync when online
- **Push Notifications:** Reminders for daily journaling
- **Data Backup:** Automatic cloud backup of diary entries

## User Experience

### Screen Flow

1. **Onboarding Screen**
   - App introduction and permissions request (microphone, storage)
   - Quick tutorial on voice recording

2. **Home/Dashboard Screen**
   - Today's mood indicator
   - Quick access to record new entry
   - Recent entries preview
   - Monthly timeline overview

3. **Recording Screen (Screen 1)**
   - Large hold-to-record button
   - Real-time waveform visualization
   - Recording duration counter
   - Cancel and save options

4. **Diary Entry Screen (Screen 2)**
   - AI-formatted diary entry display
   - Edit mode for user refinements
   - Save and share options
   - Mood selection

5. **Monthly Timeline Screen (Screen 3)**
   - Calendar view with mood-colored dates
   - Interactive mood graph
   - Entry previews on date selection
   - Monthly insights summary

6. **Settings Screen**
   - Account management
   - Notification preferences
   - Data export options
   - Privacy settings

### User Stories

- As a user, I want to hold a button to start recording my thoughts so that I can quickly capture my day without typing.
- As a user, I want the AI to format my voice recording into a beautiful diary entry so that I can read and reflect on it easily.
- As a user, I want to see my mood trends over time so that I can track my emotional well-being.
- As a user, I want to share my AI-summarized diary on social media so that I can engage with friends and build a journaling community.
- As a user, I want my data to be secure and private so that I can trust the app with my personal thoughts.

## Technical Requirements

### Platform Support

- **Mobile:** iOS 12+, Android API 21+
- **Web:** Modern browsers with WebRTC support
- **Framework:** React Native with Expo for cross-platform development

### Dependencies

- React Native
- Expo SDK
- React Navigation
- Redux Toolkit for state management
- React Native Audio Recorder/Player
- Axios for API calls
- AsyncStorage for local storage

### AI Integration

- Speech-to-Text: HuggingFace `Systran/faster-whisper-tiny.en` via internal AI backend
- Text Processing: Google Gemini / OpenRouter for diary formatting and summarization
- Mood Analysis: Custom rule-based or internal sentiment analysis logic

### Backend Requirements

- PocketBase for user authentication, data storage, and real-time features
- Secure API endpoints for AI processing
- File storage for audio recordings (encrypted)
- Database schema for users, entries, moods

## Architecture

### Frontend Architecture

```
src/
├── components/          # Shared UI components
│   ├── common/         # Reusable components (Button, Input, etc.)
│   ├── screens/        # Screen-specific components
│   └── shared/         # Cross-screen shared components
├── screens/            # Main screen components
├── navigation/         # Navigation configuration
├── services/           # API and external service integrations
├── store/              # Redux state management
├── utils/              # Utility functions
└── constants/          # App constants and configuration
```

### Backend Architecture (PocketBase)

- **Collections:**
  - Users: Authentication and profile data
  - DiaryEntries: Text content, metadata, mood scores
  - AudioFiles: Encrypted audio storage
  - Moods: Mood tracking data
  - Settings: User preferences

- **API Endpoints:**
  - Authentication: Login, register, token refresh
  - Diary: CRUD operations for entries
  - Audio: Upload, process, delete
  - Analytics: Mood trends, usage statistics

## PocketBase Integration Plan

### Setup and Configuration

1. **Install PocketBase:** Deploy PocketBase instance (self-hosted or cloud)
2. **Database Schema Design:**
   - Users collection with auth fields
   - DiaryEntries collection with relations to users
   - AudioFiles collection for secure storage
   - Moods collection for timeline data

3. **Authentication Setup:**
   - Configure PocketBase auth with JWT tokens
   - Implement token refresh mechanism
   - Secure password policies

### Integration Steps

1. **Client SDK Integration:**
   - Install PocketBase JavaScript SDK
   - Configure connection in React Native app
   - Implement authentication flows

2. **Data Synchronization:**
   - Real-time subscriptions for diary updates
   - Offline queue for sync when online
   - Conflict resolution for concurrent edits

3. **File Storage:**
   - Audio file upload to PocketBase
   - Encryption at rest and in transit
   - CDN integration for fast access

4. **API Development:**
   - Custom endpoints for AI processing
   - Webhook integration for external services
   - Rate limiting and security measures

### Security Implementation

- **Data Encryption:** End-to-end encryption for audio files
- **API Security:** HTTPS, API key authentication, rate limiting
- **User Data Protection:** GDPR compliance, data export/deletion
- **Audit Logging:** Track all data access and modifications

## Security and Vulnerabilities

### Data Security

- **Encryption:** AES-256 encryption for stored audio files
- **Transmission:** TLS 1.3 for all data transfers
- **Storage:** Secure cloud storage with access controls

### Authentication Security

- **Token Management:** Secure JWT implementation with expiration
- **Password Policies:** PW not required, just send the magic link to loggedIn on his email.
- **Session Management:** Session will stay 10 Days active after 10days inactivity user loggedOut and ask to send a magiclink on his email. Hanlding of tokens: accessToken expire within 5min and from RefreshToken it will get a new accessToken.

### Privacy Considerations

- **Data Minimization:** Only collect necessary user data
- **User Consent:** Clear privacy policy and data usage agreements
- **Data Deletion:** Easy account deletion with complete data removal

### Vulnerability Mitigation

- **Input Validation:** Sanitize all user inputs
- **Dependency Updates:** Regular security updates for all libraries
- **Code Review:** Security-focused code reviews
- **Penetration Testing:** Regular security audits

### Compliance

- **GDPR:** EU data protection compliance
- **CCPA:** California privacy law compliance
- **HIPAA:** If handling sensitive health data (mood tracking)

## App Icons and Assets

### Icon Requirements

- **iOS:** 1024x1024px PNG, various sizes for different devices
- **Android:** Adaptive icons, various DPI support (mdpi, hdpi, xhdpi, xxhdpi, xxxhdpi)
- **Web:** Favicon in multiple sizes, PWA icons

### Design Guidelines

- **Style:** Minimalist, calming design with voice/audio theme
- **Colors:** Soft blues and greens for trust and calmness
- **Typography:** Clean, readable fonts for diary content

### Asset Pipeline

1. Design master icon in vector format (SVG)
2. Generate platform-specific sizes automatically
3. Optimize file sizes for performance
4. Include in build process

## Development Plan

### Phase 1: Foundation (Weeks 1-4)

- Set up React Native project with Expo
- Implement basic navigation
- Create shared component library
- Set up PocketBase backend

### Phase 2: Core Features (Weeks 5-12)

- Voice recording functionality
- AI integration for transcription
- Diary entry formatting and display
- Basic mood tracking

### Phase 3: Advanced Features (Weeks 13-20)

- Monthly timeline visualization
- Social sharing features
- Offline support
- Push notifications

### Phase 4: Polish and Launch (Weeks 21-24)

- UI/UX refinements
- Security hardening
- Performance optimization
- Beta testing and bug fixes

### Phase 5: Post-Launch (Ongoing)

- User feedback integration
- Feature enhancements
- Security updates
- Platform expansions

## Timeline

- **Q1 2024:** MVP development and testing
- **Q2 2024:** Full feature implementation
- **Q3 2024:** Beta release and user testing
- **Q4 2024:** Official launch on all platforms

## Success Metrics

### User Engagement

- Daily active users (DAU)
- Session duration
- Recording frequency
- Share rate on social media

### Business Metrics

- User acquisition and retention
- App store ratings and reviews
- Conversion from free to premium (if applicable)

### Technical Metrics

- App performance (load times, crash rates)
- API response times
- Data security compliance

## Risks and Mitigations

### Technical Risks

- AI API reliability: Implement fallback transcription methods
- Cross-platform compatibility: Extensive device testing
- Audio quality issues: Implement audio preprocessing

### Business Risks

- Market competition: Focus on unique AI formatting feature
- User privacy concerns: Transparent privacy policy and security measures
- Viral adoption: Built-in sharing features and social proof

### Operational Risks

- Development delays: Agile methodology with regular milestones
- Security breaches: Regular security audits and penetration testing
- Scalability issues: Cloud infrastructure with auto-scaling

## Conclusion

AI Voice Diary represents an innovative approach to digital journaling, combining the convenience of voice recording with AI-powered insights. By focusing on user experience, security, and viral potential, the app has strong potential for user adoption and engagement. The comprehensive technical foundation with PocketBase backend and React Native cross-platform support ensures scalability and maintainability.

Always Use icons from these
Use SVG icons on bottom navigation icons,
https://www.flaticon.com/
https://icons8.com/icons
https://freeicons.io/
