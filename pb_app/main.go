package main

import (
	"bufio"
	"bytes"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/gorilla/websocket"
	"github.com/joho/godotenv"
	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool { return true },
}

// ptr is a helper to return a pointer to a value
func ptr[T any](v T) *T {
	return &v
}

func main() {
	// Load .env if exists
	_ = godotenv.Load()

	initGeminiKeys()

	app := pocketbase.New()

	// Default to "serve" if no arguments provided
	if len(os.Args) == 1 {
		os.Args = append(os.Args, "serve")
	}

	fmt.Println("Registering OnServe hook...")
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		if err := bootstrapCategoriesCollection(app); err != nil {
			log.Printf("Error bootstrapping categories collection: %v", err)
		}

		if err := bootstrapCollection(app); err != nil {
			log.Printf("Error bootstrapping collection: %v", err)
		}

		if err := bootstrapMoodsCollection(app); err != nil {
			log.Printf("Error bootstrapping moods collection: %v", err)
		}

		// Configure SMTP for production
		if err := configureSMTP(app); err != nil {
			log.Printf("Error configuring SMTP: %v", err)
		}

		// Configure users for OTP (Production Level)
		if err := configureUsersCollection(app); err != nil {
			log.Printf("Error configuring users collection: %v", err)
		}

		// Health check
		e.Router.GET("/health", func(c *core.RequestEvent) error {
			return c.JSON(http.StatusOK, map[string]string{"status": "ok"})
		})

		// API Group for better management
		apiGroup := e.Router.Group("")

		// Real-time chunked transcription (WebSocket)
		apiGroup.GET("/ws/transcribe", handleTranscribeWS)

		// Legacy speech to text (Fallback only)
		apiGroup.POST("/speech-to-text", handleSpeechToText)

		// Processing APIs
		apiGroup.POST("/format-diary", handleFormatDiary)
		apiGroup.POST("/summarize", handleSummarize)

		// Static files - must be last
		e.Router.GET("/{path...}", apis.Static(os.DirFS("./pb_public"), false))

		return e.Next()
	})

	if err := app.Start(); err != nil {
		log.Fatal(err)
	}
}

func bootstrapCollection(app *pocketbase.PocketBase) error {
	fmt.Printf("Bootstrapping diary_entries collection...\n")
	collection, err := app.FindCollectionByNameOrId("diary_entries")
	if err != nil {
		collection = core.NewBaseCollection("diary_entries")
	}

	collection.Name = "diary_entries"
	collection.Type = core.CollectionTypeBase
	collection.ListRule = ptr("user.id = @request.auth.id")
	collection.ViewRule = ptr("user.id = @request.auth.id")
	collection.CreateRule = ptr("user.id = @request.auth.id")
	collection.UpdateRule = ptr("user.id = @request.auth.id")
	collection.DeleteRule = ptr("user.id = @request.auth.id")

	// Helper to ensure field exists
	ensureField := func(name string, field core.Field) {
		if f := collection.Fields.GetByName(name); f == nil {
			fmt.Printf("Adding field %s to %s\n", name, collection.Name)
			collection.Fields.Add(field)
		}
	}

	ensureField("user", &core.RelationField{
		Name:          "user",
		CollectionId:  "_pb_users_auth_",
		MaxSelect:     1,
		Required:      true,
		CascadeDelete: true,
	})

	ensureField("title", &core.TextField{
		Name:     "title",
		Required: true,
	})

	ensureField("content", &core.TextField{
		Name: "content",
	})

	ensureField("summary", &core.TextField{
		Name: "summary",
	})

	ensureField("mood", &core.TextField{
		Name: "mood",
	})

	ensureField("mood_score", &core.NumberField{
		Name: "mood_score",
	})

	ensureField("sentiment", &core.TextField{
		Name: "sentiment",
	})

	ensureField("personal_notes", &core.TextField{
		Name: "personal_notes",
	})

	ensureField("audio_file", &core.FileField{
		Name:      "audio_file",
		MaxSelect: 1,
		MaxSize:   52428800, // 50MB
	})

	categoriesCol, err := app.FindCollectionByNameOrId("categories")
	categoriesId := "pbc_3292755704" // fallback default
	if err == nil {
		categoriesId = categoriesCol.Id
	}

	ensureField("category", &core.RelationField{
		Name:         "category",
		CollectionId: categoriesId,
		MaxSelect:    1,
		Required:     false,
	})

	fmt.Printf("Saving diary_entries collection...\n")
	if err := app.Save(collection); err != nil {
		fmt.Printf("Failed to save diary_entries collection: %v\n", err)
		return err
	}
	fmt.Printf("Diary entries collection saved successfully.\n")
	return nil
}

func bootstrapMoodsCollection(app *pocketbase.PocketBase) error {
	collection, err := app.FindCollectionByNameOrId("moods")
	if err != nil {
		collection = core.NewBaseCollection("moods")
	}

	collection.Name = "moods"
	collection.Type = core.CollectionTypeBase
	collection.ListRule = ptr("user = '' || user = @request.auth.id")
	collection.ViewRule = ptr("user = '' || user = @request.auth.id")
	collection.CreateRule = ptr("user = @request.auth.id")
	collection.UpdateRule = ptr("user = @request.auth.id")
	collection.DeleteRule = ptr("user = @request.auth.id")

	ensureField := func(name string, field core.Field) {
		if f := collection.Fields.GetByName(name); f == nil {
			collection.Fields.Add(field)
		}
	}

	fmt.Printf("Bootstrapping moods collection...\n")
	ensureField("name", &core.TextField{
		Name:     "name",
		Required: true,
	})

	ensureField("user", &core.RelationField{
		Name:          "user",
		CollectionId:  "_pb_users_auth_",
		MaxSelect:     1,
		Required:      false,
		CascadeDelete: true,
	})

	fmt.Printf("Saving moods collection...\n")
	if err := app.Save(collection); err != nil {
		fmt.Printf("Failed to save moods collection: %v\n", err)
		return err
	}
	fmt.Printf("Moods collection saved successfully.\n")

	// Seed predefined moods
	predefined := []string{"Happy", "Calm", "Anxious", "Sad"}
	for _, name := range predefined {
		record, _ := app.FindFirstRecordByFilter("moods", "name={:name} && user=''", dbx.Params{"name": name})
		if record == nil {
			record = core.NewRecord(collection)
			record.Set("name", name)
			record.Set("user", "")
			app.Save(record)
		}
	}

	return nil
}

func bootstrapCategoriesCollection(app *pocketbase.PocketBase) error {
	collection, err := app.FindCollectionByNameOrId("categories")
	if err != nil {
		collection = core.NewBaseCollection("categories")
	}

	collection.Name = "categories"
	collection.Type = core.CollectionTypeBase
	collection.ListRule = ptr("user = '' || user = @request.auth.id")
	collection.ViewRule = ptr("user = '' || user = @request.auth.id")
	collection.CreateRule = ptr("user = @request.auth.id")
	collection.UpdateRule = ptr("user = @request.auth.id")
	collection.DeleteRule = ptr("user = @request.auth.id")

	ensureField := func(name string, field core.Field) {
		if f := collection.Fields.GetByName(name); f == nil {
			collection.Fields.Add(field)
		}
	}

	fmt.Printf("Bootstrapping categories collection...\n")
	ensureField("name", &core.TextField{
		Name:     "name",
		Required: true,
	})

	ensureField("user", &core.RelationField{
		Name:          "user",
		CollectionId:  "_pb_users_auth_",
		MaxSelect:     1,
		Required:      false,
		CascadeDelete: true,
	})

	fmt.Printf("Saving categories collection...\n")
	if err := app.Save(collection); err != nil {
		fmt.Printf("Failed to save categories collection: %v\n", err)
		return err
	}
	fmt.Printf("Categories collection saved successfully.\n")

	// Seed predefined categories
	predefined := []string{"Personal", "Work", "Ideas", "Health", "Gratitude", "Reflections"}
	for _, name := range predefined {
		record, _ := app.FindFirstRecordByFilter("categories", "name={:name} && user=''", dbx.Params{"name": name})
		if record == nil {
			record = core.NewRecord(collection)
			record.Set("name", name)
			record.Set("user", "")
			if err := app.Save(record); err != nil {
				fmt.Printf("Failed to seed category %s: %v\n", name, err)
			}
		}
	}

	return nil
}

func configureSMTP(app *pocketbase.PocketBase) error {
	settings := app.Settings()

	// Load from env
	host := os.Getenv("SMTP_HOST")
	if host == "" {
		return nil // Skip if not configured
	}

	settings.SMTP.Enabled = true
	settings.SMTP.Host = host
	settings.SMTP.Port = 587 // Default common port
	if port := os.Getenv("SMTP_PORT"); port != "" {
		fmt.Sscanf(port, "%d", &settings.SMTP.Port)
	}
	settings.SMTP.Username = os.Getenv("SMTP_USERNAME")
	settings.SMTP.Password = os.Getenv("SMTP_PASSWORD")

	// Port 465 is usually SSL/TLS, port 587 is usually STARTTLS
	settings.SMTP.TLS = (settings.SMTP.Port == 465)

	// Also set the app name and URL for emails
	settings.Meta.AppName = "AI Voice Diary"
	settings.Meta.AppURL = os.Getenv("APP_URL")
	if settings.Meta.AppURL == "" {
		settings.Meta.AppURL = "http://localhost:8090"
	}

	// Important for delivery: Sender Name and Address
	settings.Meta.SenderName = "AI Voice Diary"
	settings.Meta.SenderAddress = settings.SMTP.Username
	if addr := os.Getenv("SMTP_SENDER_ADDRESS"); addr != "" {
		settings.Meta.SenderAddress = addr
	}

	return app.Save(settings)
}

func configureUsersCollection(app *pocketbase.PocketBase) error {
	users, err := app.FindCollectionByNameOrId("users")
	if err != nil {
		return err
	}

	// Production Level OTP Config
	users.OTP.Enabled = true
	users.OTP.Duration = 300 // 5 minutes
	users.OTP.Length = 6     // 6 digits

	// Set an empathic email template
	users.OTP.EmailTemplate.Subject = "Your AI Voice Diary Access Code"
	users.OTP.EmailTemplate.Body = "Hello,\n\nYour access code for AI Voice Diary is: {OTP}\n\nThis code will expire in 5 minutes.\n\nStay mindful,\nAI Voice Diary Team"

	// Session Management: 10 days active
	users.AuthToken.Duration = 864000 // 10 days in seconds

	return app.Save(users)
}

func getPythonExecutable() string {
	defaultPython := "python3"
	if envPython := os.Getenv("PYTHON_PATH"); envPython != "" {
		defaultPython = envPython
	}

	cwd, _ := os.Getwd()
	venvPythonUnix := filepath.Join(cwd, ".venv", "bin", "python")
	venvPythonWin := filepath.Join(cwd, ".venv", "Scripts", "python.exe")

	if _, err := os.Stat(venvPythonUnix); err == nil {
		return venvPythonUnix
	}
	if _, err := os.Stat(venvPythonWin); err == nil {
		return venvPythonWin
	}

	return defaultPython
}

func handleSpeechToText(c *core.RequestEvent) error {
	file, header, err := c.Request.FormFile("file")
	if err != nil {
		return apis.NewBadRequestError("Audio file is required", err)
	}
	defer file.Close()

	model := c.Request.FormValue("model")
	if model == "" {
		model = os.Getenv("LOCAL_MODEL")
		if model == "" {
			model = "Systran/faster-whisper-tiny.en"
		}
	}

	// Create temp file for original upload
	ext := filepath.Ext(header.Filename)
	if ext == "" {
		ext = ".m4a"
	}
	tempFile, err := os.CreateTemp("", "ai-diary-orig-*"+ext)
	if err != nil {
		return apis.NewInternalServerError("Failed to create temp file", err)
	}
	tempPath := tempFile.Name()
	defer os.Remove(tempPath)

	n, err := io.Copy(tempFile, file)
	tempFile.Close()
	if err != nil {
		return apis.NewInternalServerError("Failed to save audio file", err)
	}

	if n == 0 {
		return apis.NewBadRequestError("Audio file is empty", nil)
	}

	// Convert to WAV using afconvert (native macOS tool, better for Apple formats)
	wavFile, err := os.CreateTemp("", "ai-diary-conv-*.wav")
	if err != nil {
		return apis.NewInternalServerError("Failed to create wav temp file", err)
	}
	wavPath := wavFile.Name()
	wavFile.Close()
	defer os.Remove(wavPath)

	// afconvert -f WAVE -d LEI16@16000 input output.wav
	convCmd := exec.Command("afconvert", "-f", "WAVE", "-d", "LEI16@16000", tempPath, wavPath)
	var convStderr bytes.Buffer
	convCmd.Stderr = &convStderr
	if err := convCmd.Run(); err != nil {
		log.Printf("afconvert error: %s", convStderr.String())
		// Fallback to ffmpeg if afconvert fails
		log.Printf("Attempting ffmpeg fallback...")
		ffmpegCmd := exec.Command("ffmpeg", "-y", "-i", tempPath, "-ar", "16000", "-ac", "1", wavPath)
		if err := ffmpegCmd.Run(); err != nil {
			return apis.NewInternalServerError(fmt.Sprintf("Audio conversion failed (afconvert & ffmpeg): %s", convStderr.String()), err)
		}
	}

	// Run transcription script on the WAV file
	python := getPythonExecutable()
	cwd, _ := os.Getwd()
	scriptPath := filepath.Join(cwd, "transcribe.py")

	cmd := exec.Command(python, scriptPath, "--audio", wavPath, "--model", model)
	stdout, _ := cmd.StdoutPipe()
	stderr, _ := cmd.StderrPipe()

	if err := cmd.Start(); err != nil {
		log.Printf("Failed to start transcription: %v", err)
		return apis.NewInternalServerError("Failed to start transcription", err)
	}

	// Stream results to client
	w := c.Response
	w.Header().Set("Content-Type", "application/x-ndjson")
	w.Header().Set("Transfer-Encoding", "chunked")
	w.WriteHeader(http.StatusOK)

	scanner := bufio.NewScanner(stdout)
	for scanner.Scan() {
		line := scanner.Text()
		if strings.TrimSpace(line) == "" {
			continue
		}
		fmt.Fprintf(w, "%s\n", line)
		if flusher, ok := w.(http.Flusher); ok {
			flusher.Flush()
		}
	}

	if err := cmd.Wait(); err != nil {
		stderrLog, _ := io.ReadAll(stderr)
		log.Printf("Transcription script error: %v, stderr: %s", err, string(stderrLog))
		// If we already sent status OK, we can't send a new error status,
		// but the client will catch the stream ending abruptly or check if any text was received.
	}

	return nil
}

func handleFormatDiary(c *core.RequestEvent) error {
	var body struct {
		Transcript string `json:"transcript"`
	}
	if err := c.BindBody(&body); err != nil {
		return apis.NewBadRequestError("Invalid request body", err)
	}

	if body.Transcript == "" {
		return apis.NewBadRequestError("Transcript is required", nil)
	}

	// Ensure we have at least one AI key configured
	if len(geminiKeys) == 0 && os.Getenv("OPENROUTER_API_KEY") == "" {
		log.Println("Warning: No AI API keys configured. Returning placeholder data.")
		return c.JSON(http.StatusOK, map[string]interface{}{
			"title":      "AI Voice Diary entry",
			"content":    body.Transcript,
			"summary":    body.Transcript,
			"mood":       "neutral",
			"mood_score": 5,
			"sentiment":  "neutral",
		})
	}

	prompt := fmt.Sprintf(`You are an empathic, professional diary assistant.
Transform the following spoken transcript into a beautiful, cohesive diary entry.
- "title": Create a short, meaningful title that captures the essence of the day.
- "content": A polished version of the transcript, fixed for grammar and flow, but preserving the original emotion and "voice" of the user.
- "summary": A concise 2-3 sentence summary that highlights the most important events or feelings shared.
- "mood": A single word describing the overall mood (e.g., Joyful, Reflective, Stressed, Calm).
- "mood_score": A number from 1 to 10 (1 = very low, 10 = ecstatic).
- "sentiment": Either "positive", "neutral", or "negative".

Return ONLY valid JSON.

Transcript:
%s`, body.Transcript)

	result, err := callAI(prompt)
	if err != nil {
		log.Printf("AI processing error: %v. Returning fallback placeholder.", err)
		return c.JSON(http.StatusOK, map[string]interface{}{
			"title":      "AI Voice Diary entry",
			"content":    body.Transcript,
			"summary":    body.Transcript,
			"mood":       "neutral",
			"mood_score": 5,
			"sentiment":  "neutral",
		})
	}

	// Clean JSON if it's wrapped in backticks
	cleanedResult := cleanJSON(result)

	var parsed map[string]interface{}
	if err := json.Unmarshal([]byte(cleanedResult), &parsed); err != nil {
		return c.JSON(http.StatusOK, map[string]interface{}{
			"title":      "AI Voice Diary entry",
			"content":    body.Transcript,
			"summary":    body.Transcript,
			"mood":       "neutral",
			"mood_score": 5,
			"sentiment":  "neutral",
		})
	}

	return c.JSON(http.StatusOK, parsed)
}

func cleanJSON(input string) string {
	first := strings.Index(input, "{")
	last := strings.LastIndex(input, "}")
	if first != -1 && last != -1 && last > first {
		return input[first : last+1]
	}
	return strings.TrimSpace(input)
}

func handleSummarize(c *core.RequestEvent) error {
	var body struct {
		Text string `json:"text"`
	}
	if err := c.BindBody(&body); err != nil {
		return apis.NewBadRequestError("Invalid request body", err)
	}

	if body.Text == "" {
		return apis.NewBadRequestError("Text is required", nil)
	}

	if len(geminiKeys) == 0 && os.Getenv("OPENROUTER_API_KEY") == "" {
		return c.JSON(http.StatusOK, map[string]string{"summary": body.Text, "text": body.Text})
	}

	prompt := fmt.Sprintf("Summarize the following diary content in one or two concise sentences:\n\n%s", body.Text)

	summary, err := callAI(prompt)
	if err != nil {
		log.Printf("Summarization error: %v", err)
		return apis.NewInternalServerError("Summarization failed", err)
	}

	return c.JSON(http.StatusOK, map[string]string{"summary": summary, "text": body.Text})
}

var (
	geminiKeys []string
	keyMutex   sync.Mutex
	keyIndex   int
)

func initGeminiKeys() {
	keysStr := os.Getenv("GEMINI_API_KEYS")
	if keysStr == "" {
		// Fallback to single key if exists
		if singleKey := os.Getenv("GEMINI_API_KEY"); singleKey != "" {
			geminiKeys = []string{singleKey}
		}
		return
	}
	geminiKeys = strings.Split(keysStr, ",")
	for i := range geminiKeys {
		k := strings.TrimSpace(geminiKeys[i])
		k = strings.Trim(k, "\"")
		geminiKeys[i] = k
	}
	log.Printf("Initialized %d Gemini API keys for rotation", len(geminiKeys))
}

func getNextGeminiKey() string {
	keyMutex.Lock()
	defer keyMutex.Unlock()
	if len(geminiKeys) == 0 {
		return ""
	}
	key := geminiKeys[keyIndex]
	keyIndex = (keyIndex + 1) % len(geminiKeys)
	return key
}

// callAI attempts to call Gemini with key rotation and retries, falling back to OpenRouter if needed
func callAI(prompt string) (string, error) {
	if len(geminiKeys) > 0 {
		// Try each Gemini key once
		for i := 0; i < len(geminiKeys); i++ {
			apiKey := getNextGeminiKey()
			result, err := callGeminiWithKey(prompt, apiKey)
			if err == nil {
				return result, nil
			}
			log.Printf("Gemini key %d failed: %v. Trying next key...", keyIndex, err)
		}
	}

	// Fallback to OpenRouter
	if os.Getenv("OPENROUTER_API_KEY") != "" {
		log.Println("All Gemini keys failed or none configured. Falling back to OpenRouter...")
		return callOpenRouter(prompt)
	}

	return "", fmt.Errorf("all AI providers failed or none configured")
}

func callGeminiWithKey(prompt string, apiKey string) (string, error) {
	model := os.Getenv("GEMINI_MODEL")
	if model == "" {
		model = "gemini-2.5-flash-lite"
	}

	url := fmt.Sprintf("https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent?key=%s", model, apiKey)

	requestBody, _ := json.Marshal(map[string]interface{}{
		"contents": []map[string]interface{}{
			{
				"parts": []map[string]interface{}{
					{"text": prompt},
				},
			},
		},
		"generationConfig": map[string]interface{}{
			"temperature": 0.7,
		},
	})

	req, _ := http.NewRequest("POST", url, bytes.NewBuffer(requestBody))
	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{Timeout: 30 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return "", fmt.Errorf("status %d: %s", resp.StatusCode, string(body))
	}

	var result struct {
		Candidates []struct {
			Content struct {
				Parts []struct {
					Text string `json:"text"`
				} `json:"parts"`
			} `json:"content"`
		} `json:"candidates"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return "", err
	}

	if len(result.Candidates) == 0 || len(result.Candidates[0].Content.Parts) == 0 {
		return "", fmt.Errorf("empty response from Gemini")
	}

	return result.Candidates[0].Content.Parts[0].Text, nil
}

func callOpenRouter(prompt string) (string, error) {
	apiKey := os.Getenv("OPENROUTER_API_KEY")
	if apiKey == "" {
		return "", fmt.Errorf("OPENROUTER_API_KEY not set")
	}
	model := os.Getenv("OPENROUTER_MODEL")
	if model == "" {
		model = "google/gemini-pro"
	}

	requestBody, _ := json.Marshal(map[string]interface{}{
		"model": model,
		"messages": []map[string]string{
			{"role": "user", "content": prompt},
		},
		"temperature": 0.7,
	})

	req, _ := http.NewRequest("POST", "https://openrouter.ai/v1/chat/completions", bytes.NewBuffer(requestBody))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+apiKey)

	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return "", fmt.Errorf("OpenRouter error: %s", string(body))
	}

	var result struct {
		Choices []struct {
			Message struct {
				Content string `json:"content"`
			} `json:"message"`
		} `json:"choices"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return "", err
	}

	if len(result.Choices) == 0 {
		return "", fmt.Errorf("no choices returned from AI")
	}

	return result.Choices[0].Message.Content, nil
}

func handleTranscribeWS(c *core.RequestEvent) error {
	ws, err := upgrader.Upgrade(c.Response, c.Request, nil)
	if err != nil {
		log.Printf("WS Upgrade error: %v", err)
		return err
	}
	defer ws.Close()

	log.Println("New transcription WebSocket connection established")

	// We'll feed raw PCM to the transcription script
	python := getPythonExecutable()
	cwd, _ := os.Getwd()
	scriptPath := filepath.Join(cwd, "transcribe_stream.py")

	// Start transcription script expecting raw PCM
	cmd := exec.Command(python, scriptPath, "--format", "raw")
	stdin, err := cmd.StdinPipe()
	if err != nil {
		return err
	}
	stdout, err := cmd.StdoutPipe()
	if err != nil {
		return err
	}
	stderr, _ := cmd.StderrPipe()

	if err := cmd.Start(); err != nil {
		log.Printf("Failed to start transcription script: %v", err)
		return err
	}

	// Goroutine to read results from script and send to WS
	go func() {
		scanner := bufio.NewScanner(stdout)
		for scanner.Scan() {
			line := scanner.Text()
			if err := ws.WriteMessage(websocket.TextMessage, []byte(line)); err != nil {
				break
			}
		}
	}()

	// Goroutine to capture errors
	go func() {
		errOutput, _ := io.ReadAll(stderr)
		if len(errOutput) > 0 {
			log.Printf("Transcription script error: %s", string(errOutput))
		}
	}()

	// Receive audio chunks from client
	for {
		mt, message, err := ws.ReadMessage()
		if err != nil {
			break
		}
		var audioData []byte
		if mt == websocket.BinaryMessage {
			audioData = message
		} else if mt == websocket.TextMessage {
			decoded, err := base64.StdEncoding.DecodeString(string(message))
			if err != nil {
				log.Printf("Base64 decode error: %v", err)
				continue
			}
			audioData = decoded
		} else {
			continue
		}

		if len(audioData) > 0 {
			// Convert this chunk to raw PCM using ffmpeg
			// We use .wav now as it's the most stable format for streaming chunks
			tmpChunk, err := os.CreateTemp("", "chunk-*.wav")
			if err != nil {
				continue
			}
			tmpChunk.Write(audioData)
			tmpChunk.Close()
			chunkPath := tmpChunk.Name()
			var tmpWav string

			// Try ffmpeg first
			ffmpeg := exec.Command("ffmpeg", "-y", "-i", chunkPath, "-f", "s16le", "-ar", "16000", "-ac", "1", "pipe:1")
			var ffmpegErr bytes.Buffer
			ffmpeg.Stderr = &ffmpegErr

			pcmOutput, err := ffmpeg.Output()
			if err != nil {
				log.Printf("ffmpeg chunk conversion error: %v, trying afconvert", err)

				tmpWav = chunkPath + ".wav"
				af := exec.Command("afconvert", "-f", "WAVE", "-d", "LEI16@16000", chunkPath, tmpWav)
				if afErr := af.Run(); afErr == nil {
					ffmpeg2 := exec.Command("ffmpeg", "-y", "-i", tmpWav, "-f", "s16le", "-ar", "16000", "-ac", "1", "pipe:1")
					pcmOutput, _ = ffmpeg2.Output()
					err = nil // Reset error state
				} else {
					log.Printf("afconvert also failed: %v", afErr)
				}
			}
			os.Remove(chunkPath)
			if tmpWav != "" {
				os.Remove(tmpWav)
			}

			if err == nil && len(pcmOutput) > 0 {
				stdin.Write(pcmOutput)
			}
		}
	}

	stdin.Close()
	cmd.Wait()

	log.Println("Transcription WebSocket connection closed")
	return nil
}
