package main

import (
	"fmt"
	"log"
	"net/mail"
	"os"
	"reflect"

	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/tools/mailer"
)

func main() {
	app := pocketbase.New()
	
	if err := app.Bootstrap(); err != nil {
		log.Fatalf("Failed to bootstrap app: %v", err)
	}
	
	collections := []string{"diary_entries", "moods", "users"}
	
	for _, name := range collections {
		fmt.Printf("\nIntrospecting '%s' collection...\n", name)
		collection, err := app.FindCollectionByNameOrId(name)
		if err != nil {
			log.Printf("Collection '%s' not found: %v", name, err)
			continue
		}

		fmt.Printf("Collection ID: %s, Name: %s\n", collection.Id, collection.Name)
		for _, field := range collection.Fields {
			fmt.Printf("- Field: %s, Type: %s, System: %v\n", field.GetName(), reflect.TypeOf(field).String(), field.GetSystem())
		}
	}

	// Introspect SMTP Settings
	fmt.Printf("\nIntrospecting Settings...\n")
	settings := app.Settings()
	fmt.Printf("SMTP Enabled: %v\n", settings.SMTP.Enabled)
	fmt.Printf("SMTP Host: %s\n", settings.SMTP.Host)
	fmt.Printf("SMTP Port: %d\n", settings.SMTP.Port)
	fmt.Printf("SMTP Username: %s\n", settings.SMTP.Username)
	fmt.Printf("SMTP TLS: %v\n", settings.SMTP.TLS)
	fmt.Printf("SMTP Sender Name: %s\n", settings.Meta.SenderName)
	fmt.Printf("SMTP Sender Address: %s\n", settings.Meta.SenderAddress)
	fmt.Printf("App Name: %s\n", settings.Meta.AppName)
	fmt.Printf("App URL: %s\n", settings.Meta.AppURL)

	// Test SMTP if an email is provided in env
	if testEmail := os.Getenv("TEST_EMAIL"); testEmail != "" {
		fmt.Printf("\nTesting SMTP by sending to %s...\n", testEmail)
		message := &mailer.Message{
			From: mail.Address{
				Address: settings.Meta.SenderAddress,
				Name:    settings.Meta.SenderName,
			},
			To:      []mail.Address{{Address: testEmail}},
			Subject: "SMTP Test from AI Voice Diary",
			HTML:    "If you are seeing this, your SMTP configuration is working correctly!",
		}

		if err := app.NewMailClient().Send(message); err != nil {
			log.Printf("SMTP Test FAILED: %v\n", err)
		} else {
			fmt.Printf("SMTP Test SUCCESS! Check your inbox at %s\n", testEmail)
		}
	}

	log.Println("\nIntrospection complete.")
}
