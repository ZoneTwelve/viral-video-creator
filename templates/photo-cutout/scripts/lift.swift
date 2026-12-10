// Cuts the foreground subject out of each image with macOS Vision (the subject lifting that Photos uses) and writes a
// transparent PNG with a white paper edge around the outline. Local and free; needs macOS 14 or newer.
// Usage: swift lift.swift [--edge <px>] <in.png> <out.png> [<in2> <out2> …]
//        swift lift.swift [--edge <px>] --folder <frames-in> <frames-out>     (every .png, same file names)
import Foundation
import Vision
import CoreImage
import CoreImage.CIFilterBuiltins

var args = Array(CommandLine.arguments.dropFirst()), edge = 9.0, pairs: [(URL, URL)] = []
func fail(_ text: String) -> Never { FileHandle.standardError.write((text + "\n").data(using: .utf8)!); exit(1) }
if let i = args.firstIndex(of: "--edge"), i + 1 < args.count { edge = Double(args[i + 1]) ?? edge; args.removeSubrange(i...i + 1) }
if let i = args.firstIndex(of: "--folder"), i + 2 < args.count {
  let from = URL(fileURLWithPath: args[i + 1]), to = URL(fileURLWithPath: args[i + 2])
  try FileManager.default.createDirectory(at: to, withIntermediateDirectories: true)
  let names = try FileManager.default.contentsOfDirectory(atPath: from.path).filter { $0.hasSuffix(".png") }.sorted()
  pairs = names.map { (from.appendingPathComponent($0), to.appendingPathComponent($0)) }
} else if !args.isEmpty, args.count % 2 == 0 {
  pairs = stride(from: 0, to: args.count, by: 2).map { (URL(fileURLWithPath: args[$0]), URL(fileURLWithPath: args[$0 + 1])) }
} else { fail("usage: swift lift.swift [--edge px] <in> <out> … | --folder <in-dir> <out-dir>") }

let context = CIContext(), space = CGColorSpace(name: CGColorSpace.sRGB)!
var empty = 0
for (source, target) in pairs {
  guard let image = CIImage(contentsOf: source) else { fail("cannot read \(source.path)") }
  let handler = VNImageRequestHandler(ciImage: image), request = VNGenerateForegroundInstanceMaskRequest()
  try handler.perform([request])
  var output = CIImage.empty().cropped(to: image.extent)
  if let result = request.results?.first {
    let mask = CIImage(cvPixelBuffer: try result.generateScaledMaskForImage(forInstances: result.allInstances, from: handler))
    let blend = CIFilter.blendWithMask()
    blend.inputImage = image; blend.maskImage = mask; blend.backgroundImage = CIImage.empty()
    var person = blend.outputImage!
    if edge > 0 {
      // The paper edge: the mask grown by `edge` pixels, slightly rounded, filled with off-white, under the person.
      let grow = CIFilter.morphologyMaximum(); grow.inputImage = mask; grow.radius = Float(edge)
      let soft = CIFilter.gaussianBlur(); soft.inputImage = grow.outputImage!.clampedToExtent(); soft.radius = Float(edge / 3)
      let hard = CIFilter.colorControls(); hard.inputImage = soft.outputImage!.cropped(to: image.extent); hard.contrast = 6
      let paper = CIFilter.blendWithMask()
      paper.inputImage = CIImage(color: CIColor(red: 0.985, green: 0.98, blue: 0.965)).cropped(to: image.extent)
      paper.maskImage = hard.outputImage!; paper.backgroundImage = CIImage.empty()
      person = person.composited(over: paper.outputImage!)
    }
    output = person.cropped(to: image.extent)
  } else { empty += 1 }
  try context.writePNGRepresentation(of: output, to: target, format: .RGBA8, colorSpace: space)
}
print("lifted \(pairs.count) image(s)" + (empty > 0 ? ", \(empty) with no subject (left transparent)" : ""))
