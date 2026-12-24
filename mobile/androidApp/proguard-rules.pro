# kotlinx.serialization keeps its generated serializers via the library's own consumer rules.
# SQLCipher loads classes from JNI.
-keep class net.zetetic.database.** { *; }
-dontwarn org.slf4j.**
