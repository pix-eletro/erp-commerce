package handlers

import "testing"

func TestChannelLabel_Facebook(t *testing.T) {
	if got := channelLabel("facebook"); got != "Facebook" {
		t.Errorf("channelLabel(facebook) = %q, want Facebook", got)
	}
	if !validChannel("facebook") {
		t.Error("validChannel(facebook) = false, want true")
	}
	found := false
	for _, opt := range channelOptions() {
		if opt["value"] == "facebook" && opt["label"] == "Facebook" {
			found = true
		}
	}
	if !found {
		t.Error("channelOptions() is missing the Facebook option")
	}
}

func TestChannelLabel_IFood(t *testing.T) {
	if got := channelLabel("ifood"); got != "iFood" {
		t.Errorf("channelLabel(ifood) = %q, want iFood", got)
	}
	if !validChannel("ifood") {
		t.Error("validChannel(ifood) = false, want true")
	}
	found := false
	for _, opt := range channelOptions() {
		if opt["value"] == "ifood" && opt["label"] == "iFood" {
			found = true
		}
	}
	if !found {
		t.Error("channelOptions() is missing the iFood option")
	}
}
