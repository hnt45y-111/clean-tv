# JavaCPP / Tesseract / Leptonica: JNI bindings are looked up by name
-keep class org.bytedeco.** { *; }
-dontwarn org.bytedeco.**
-dontwarn java.awt.**
-dontwarn javax.**
# OpenCV JNI
-keep class org.opencv.** { *; }
# PDFBox loads fonts/resources and classes reflectively
-keep class com.tom_roush.** { *; }
-dontwarn com.tom_roush.**
-dontwarn com.gemalto.jp2.**
-dontwarn org.bouncycastle.**
# ZXing
-dontwarn com.google.zxing.**
-keepattributes *Annotation*, Signature, InnerClasses, EnclosingMethod
