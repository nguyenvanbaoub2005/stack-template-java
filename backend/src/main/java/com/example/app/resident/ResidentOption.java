package com.example.app.resident;

public record ResidentOption(Long id, String name, String room) {

  static ResidentOption from(Resident r) {
    return new ResidentOption(r.getId(), r.getName(), r.getRoom());
  }
}
