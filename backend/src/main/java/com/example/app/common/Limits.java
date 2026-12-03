package com.example.app.common;

/** docs/design.md の文字数・範囲の上限。 */
public final class Limits {

  public static final int RESIDENT_NAME_MAX = 50;
  public static final int RESIDENT_ROOM_MAX = 20;
  public static final int RESIDENT_NOTES_MAX = 200;
  public static final int CARE_LEVEL_MIN = 1;
  public static final int CARE_LEVEL_MAX = 5;
  public static final int CARE_RECORD_CONTENT_MAX = 1000;
  public static final int HANDOVER_BODY_MAX = 800;
  public static final int USER_NAME_MAX = 100;
  public static final int PAGE_SIZE = 20;

  private Limits() {}
}
